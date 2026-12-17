const {
  Campaign,
  User,
  CampaignApplication,
  CampaignAssignment,
  PromotionSubmission
} = require('../models');
const { reserveReward, releaseReward, settleReward, publicCampaignView } = require('../services/campaign.service');
const { recordEntry } = require('../services/ledger.service');
const { logAudit } = require('../services/audit.service');
const { ensurePositiveAmount, roundMoney } = require('../utils/money');

const ACTIVE_CAMPAIGN_STATUSES = ['ACTIVE', 'FUNDED'];
const OWNER_FILTER = (userId) => ({ brand_id: userId });
const VERIFIED = 'APPROVED';

function httpError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function campaignOwnerId(campaign) {
  return campaign.brand_id;
}

function isCampaignOwner(campaign, user) {
  return Boolean(campaign) && campaignOwnerId(campaign) === user.id;
}

async function userMap(ids) {
  const clean = [...new Set(ids.filter(Boolean))];
  if (clean.length === 0) return new Map();
  const users = await User.find({ _id: { $in: clean } })
    .select('name email role company_name phone upi_id verification_status country community_types')
    .lean();
  return new Map(users.map((user) => [user._id, user]));
}

function serializeCampaign(campaign, brand) {
  const view = publicCampaignView(campaign);
  if (brand) {
    view.brand_name = brand.company_name || brand.name || brand.email;
    view.brand_email = brand.email;
  }
  return view;
}

/* ------------------------------------------------------------------ */
/* Brand / admin campaign management                                   */
/* ------------------------------------------------------------------ */

async function listBrandCampaigns(req, res) {
  const campaigns = await Campaign.find(OWNER_FILTER(req.user.id)).sort({ created_at: -1 }).lean();
  const ids = campaigns.map((campaign) => campaign._id);

  const [appCounts, submissionCounts, brand] = await Promise.all([
    CampaignApplication.aggregate([
      { $match: { campaign_id: { $in: ids } } },
      { $group: { _id: { campaign_id: '$campaign_id', status: '$status' }, count: { $sum: 1 } } }
    ]),
    PromotionSubmission.aggregate([
      { $match: { campaign_id: { $in: ids } } },
      { $group: { _id: { campaign_id: '$campaign_id', status: '$status' }, count: { $sum: 1 } } }
    ]),
    User.findById(req.user.id).select('name email company_name').lean()
  ]);

  const appMap = new Map();
  appCounts.forEach((row) => {
    if (!appMap.has(row._id.campaign_id)) appMap.set(row._id.campaign_id, {});
    appMap.get(row._id.campaign_id)[row._id.status] = row.count;
  });
  const subMap = new Map();
  submissionCounts.forEach((row) => {
    if (!subMap.has(row._id.campaign_id)) subMap.set(row._id.campaign_id, {});
    subMap.get(row._id.campaign_id)[row._id.status] = row.count;
  });

  res.json(
    campaigns.map((campaign) => {
      const view = serializeCampaign(campaign, brand);
      view.application_counts = appMap.get(campaign._id) || {};
      view.submission_counts = subMap.get(campaign._id) || {};
      return view;
    })
  );
}

async function listAllCampaigns(req, res) {
  if (req.user.role !== 'ADMIN') throw httpError('Only NexusLink admins can view all campaigns.', 403);

  const campaigns = await Campaign.find().sort({ created_at: -1 }).lean();
  const brands = await userMap(campaigns.map(campaignOwnerId));
  res.json(
    campaigns.map((campaign) => {
      const view = serializeCampaign(campaign, brands.get(campaignOwnerId(campaign)));
      return view;
    })
  );
}

async function createCampaign(req, res) {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  const targetUrl = String(body.target_url || body.url || '').trim();
  const fixedReward = ensurePositiveAmount(body.fixed_reward ?? body.reward, 'Fixed reward');
  const totalSlots = Math.max(0, parseInt(body.total_slots ?? body.slots ?? '0', 10) || 0);
  const funding = roundMoney(body.funding_amount ?? body.budget ?? fixedReward);

  if (!title) throw httpError('Campaign title is required.');
  if (!/^https?:\/\//i.test(targetUrl)) throw httpError('Enter a valid campaign URL starting with http:// or https://.');
  if (funding <= 0) throw httpError('Campaign funding amount must be greater than zero.');

  const totalBudget = roundMoney(funding);
  const status = totalBudget >= fixedReward ? 'ACTIVE' : 'DRAFT';

  const campaign = await Campaign.create({
    brand_id: req.user.id,
    title: title.slice(0, 160),
    description: String(body.description || '').slice(0, 3000),
    target_url: targetUrl,
    fixed_reward: fixedReward,
    total_slots: totalSlots,
    approved_promotions: 0,
    total_budget: totalBudget,
    remaining_budget: totalBudget,
    reserved_amount: 0,
    paid_amount: 0,
    geo_target: Array.isArray(body.geo_target) ? body.geo_target.map(String) : ['Global'],
    community_niches: Array.isArray(body.community_niches)
      ? body.community_niches.map(String)
      : String(body.community_niches || '')
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
    status
  });

  await recordEntry({
    type: 'CAMPAIGN_FUNDED',
    accountId: req.user.id,
    campaignId: campaign._id,
    amount: totalBudget,
    direction: 'CREDIT',
    notes: `Campaign funded: ${campaign.title}`,
    createdBy: req.user.id,
    metadata: { fixed_reward: fixedReward, total_slots: totalSlots }
  });

  await logAudit({
    actor: req.user,
    action: 'CAMPAIGN_CREATED',
    entityType: 'Campaign',
    entityId: campaign._id,
    metadata: { title: campaign.title, fixed_reward: fixedReward, funding: totalBudget },
    req
  });

  res.status(201).json({ campaign: serializeCampaign(campaign) });
}

async function fundCampaign(req, res) {
  const amount = ensurePositiveAmount(req.body?.amount, 'Funding amount');
  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) throw httpError('Campaign not found.', 404);
  if (!isCampaignOwner(campaign, req.user)) throw httpError('You can only fund your own campaigns.', 403);

  campaign.total_budget = roundMoney(Number(campaign.total_budget || 0) + amount);
  campaign.remaining_budget = roundMoney(Number(campaign.remaining_budget || 0) + amount);
  if (['DRAFT', 'FUNDED'].includes(campaign.status)) {
    campaign.status = campaign.remaining_budget >= Number(campaign.fixed_reward || 0) ? 'ACTIVE' : 'FUNDED';
  }
  await campaign.save();

  await recordEntry({
    type: 'CAMPAIGN_FUNDED',
    accountId: req.user.id,
    campaignId: campaign._id,
    amount,
    direction: 'CREDIT',
    notes: `Additional funding for campaign: ${campaign.title}`,
    createdBy: req.user.id
  });

  await logAudit({
    actor: req.user,
    action: 'CAMPAIGN_FUNDED',
    entityType: 'Campaign',
    entityId: campaign._id,
    metadata: { amount },
    req
  });

  res.json({ campaign: serializeCampaign(campaign) });
}

async function updateCampaignStatus(req, res) {
  const requested = String(req.body?.status || '').toUpperCase();
  const allowed = ['ACTIVE', 'PAUSED', 'COMPLETED'];
  if (!allowed.includes(requested)) throw httpError('Invalid campaign status.');

  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) throw httpError('Campaign not found.', 404);

  const isAdmin = req.user.role === 'ADMIN';
  if (!isAdmin && !isCampaignOwner(campaign, req.user)) {
    throw httpError('You can only update your own campaigns.', 403);
  }

  if (requested === 'ACTIVE' && Number(campaign.remaining_budget || 0) < Number(campaign.fixed_reward || 0)) {
    throw httpError('Fund the campaign before activating it.');
  }

  campaign.status = requested;
  await campaign.save();

  await logAudit({
    actor: req.user,
    action: 'CAMPAIGN_STATUS_CHANGED',
    entityType: 'Campaign',
    entityId: campaign._id,
    metadata: { status: requested },
    req
  });

  res.json({ campaign: serializeCampaign(campaign) });
}

function toCleanArray(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

async function updateCampaign(req, res) {
  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) throw httpError('Campaign not found.', 404);

  const isAdmin = req.user.role === 'ADMIN';
  if (!isAdmin && !isCampaignOwner(campaign, req.user)) {
    throw httpError('You can only edit your own campaigns.', 403);
  }

  const body = req.body || {};
  const changes = {};

  if (body.title !== undefined) {
    const title = String(body.title || '').trim();
    if (!title) throw httpError('Campaign title is required.');
    changes.title = title.slice(0, 160);
  }

  if (body.target_url !== undefined || body.url !== undefined) {
    const targetUrl = String(body.target_url ?? body.url ?? '').trim();
    if (!/^https?:\/\//i.test(targetUrl)) {
      throw httpError('Enter a valid campaign URL starting with http:// or https://.');
    }
    changes.target_url = targetUrl;
  }

  if (body.description !== undefined) {
    changes.description = String(body.description || '').slice(0, 3000);
  }

  if (body.geo_target !== undefined) {
    changes.geo_target = toCleanArray(body.geo_target);
  }

  if (body.community_niches !== undefined) {
    changes.community_niches = toCleanArray(body.community_niches);
  }

  if (body.total_slots !== undefined) {
    const totalSlots = Math.max(0, parseInt(body.total_slots, 10) || 0);
    const approvedPromotions = Number(campaign.approved_promotions || 0);
    const fixedReward = Number(campaign.fixed_reward || 0);
    const reservedSlots = fixedReward > 0 ? Math.ceil(Number(campaign.reserved_amount || 0) / fixedReward) : 0;
    const minimumSlots = approvedPromotions + reservedSlots;
    if (totalSlots > 0 && totalSlots < minimumSlots) {
      throw httpError(
        `The slot limit cannot be lower than the ${minimumSlots} slots already approved or reserved.`
      );
    }
    changes.total_slots = totalSlots;
  }

  if (body.fixed_reward !== undefined) {
    const fixedReward = ensurePositiveAmount(body.fixed_reward, 'Fixed reward');
    if (Number(campaign.reserved_amount || 0) > 0) {
      throw httpError('You cannot change the fixed reward while rewards are reserved. Resolve pending promotions first.', 409);
    }
    changes.fixed_reward = fixedReward;
  }

  Object.assign(campaign, changes);

  // A draft/funded campaign becomes live once it has a fixed reward and an
  // unreserved budget that can cover at least one promotion.
  const status = String(campaign.status || '').toUpperCase();
  if (
    ['DRAFT', 'FUNDED'].includes(status) &&
    Number(campaign.fixed_reward || 0) > 0 &&
    Number(campaign.remaining_budget || 0) >= Number(campaign.fixed_reward || 0)
  ) {
    campaign.status = 'ACTIVE';
  }

  await campaign.save();

  await logAudit({
    actor: req.user,
    action: 'CAMPAIGN_UPDATED',
    entityType: 'Campaign',
    entityId: campaign._id,
    metadata: changes,
    req
  });

  res.json({ campaign: serializeCampaign(campaign) });
}

/* ------------------------------------------------------------------ */
/* Promoter marketplace + applications                                 */
/* ------------------------------------------------------------------ */

async function listMarketplace(req, res) {
  const campaigns = await Campaign.find({
    status: { $in: ACTIVE_CAMPAIGN_STATUSES },
    fixed_reward: { $gt: 0 },
    remaining_budget: { $gt: 0 }
  })
    .sort({ created_at: -1 })
    .lean();

  const [myApps, assignments, brands] = await Promise.all([
    CampaignApplication.find({ promoter_id: req.user.id }).lean(),
    CampaignAssignment.find({ promoter_id: req.user.id }).lean(),
    userMap(campaigns.map(campaignOwnerId))
  ]);

  const appMap = new Map(myApps.map((application) => [application.campaign_id, application]));
  const assignmentMap = new Map(assignments.map((assignment) => [assignment.campaign_id, assignment]));

  res.json(
    campaigns.map((campaign) => {
      const view = serializeCampaign(campaign, brands.get(campaignOwnerId(campaign)));
      const application = appMap.get(campaign._id) || null;
      const assignment = assignmentMap.get(campaign._id) || null;
      view.my_application = application;
      view.my_assignment = assignment;
      view.can_apply = !application || application.status === 'REJECTED' || application.status === 'WITHDRAWN';
      return view;
    })
  );
}

async function applyToCampaign(req, res) {
  if (req.user.role !== 'PROMOTER') throw httpError('Only promoters can apply to campaigns.', 403);

  const promoter = await User.findById(req.user.id).lean();
  if (!promoter) throw httpError('Promoter account not found.', 404);
  if (String(promoter.verification_status || '').toUpperCase() !== VERIFIED) {
    throw httpError('Your promoter verification must be approved before applying to campaigns.', 403);
  }

  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) throw httpError('Campaign not found.', 404);
  if (!ACTIVE_CAMPAIGN_STATUSES.includes(campaign.status)) throw httpError('This campaign is not accepting applications.');
  if (Number(campaign.fixed_reward || 0) <= 0) throw httpError('This campaign does not have a fixed reward configured.');
  if (Number(campaign.remaining_budget || 0) < Number(campaign.fixed_reward || 0)) {
    throw httpError('This campaign budget is currently exhausted.');
  }

  let application = await CampaignApplication.findOne({
    campaign_id: campaign._id,
    promoter_id: req.user.id
  });

  if (application && ['PENDING', 'APPROVED'].includes(application.status)) {
    throw httpError(`You already have a ${application.status.toLowerCase()} application for this campaign.`);
  }

  if (application) {
    application.status = 'PENDING';
    application.note = String(req.body?.note || '').slice(0, 1000);
    application.reviewed_by = null;
    application.reviewed_at = null;
    application.review_note = '';
    await application.save();
  } else {
    application = await CampaignApplication.create({
      campaign_id: campaign._id,
      promoter_id: req.user.id,
      note: String(req.body?.note || '').slice(0, 1000)
    });
  }

  await logAudit({
    actor: req.user,
    action: 'APPLICATION_SUBMITTED',
    entityType: 'CampaignApplication',
    entityId: application._id,
    metadata: { campaign_id: campaign._id },
    req
  });

  res.status(201).json({ application });
}

async function listMyAssignments(req, res) {
  const assignments = await CampaignAssignment.find({ promoter_id: req.user.id })
    .sort({ created_at: -1 })
    .lean();
  const campaigns = await Campaign.find({ _id: { $in: assignments.map((assignment) => assignment.campaign_id) } }).lean();
  const campaignMap = new Map(campaigns.map((campaign) => [campaign._id, campaign]));

  res.json(
    assignments.map((assignment) => ({
      ...assignment,
      campaign: serializeCampaign(campaignMap.get(assignment.campaign_id))
    }))
  );
}

async function listApplicationsForReview(req, res) {
  const filter = {};
  if (req.body?.status || req.query.status) {
    filter.status = String(req.query.status || req.body.status).toUpperCase();
  }

  let campaigns = [];
  if (req.user.role === 'BRAND') {
    campaigns = await Campaign.find(OWNER_FILTER(req.user.id)).select('_id').lean();
    filter.campaign_id = { $in: campaigns.map((campaign) => campaign._id) };
  } else if (req.user.role !== 'ADMIN') {
    throw httpError('Access denied.', 403);
  }

  const applications = await CampaignApplication.find(filter).sort({ created_at: -1 }).lean();
  const [campaignDocs, promoters] = await Promise.all([
    Campaign.find({ _id: { $in: applications.map((application) => application.campaign_id) } }).lean(),
    userMap(applications.map((application) => application.promoter_id))
  ]);
  const campaignMap = new Map(campaignDocs.map((campaign) => [campaign._id, campaign]));

  res.json(
    applications.map((application) => ({
      ...application,
      campaign: serializeCampaign(campaignMap.get(application.campaign_id)),
      promoter: promoters.get(application.promoter_id) || null
    }))
  );
}

async function reviewApplication(req, res) {
  const nextStatus = String(req.body?.status || '').toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(nextStatus)) {
    throw httpError('Review status must be APPROVED or REJECTED.');
  }

  const application = await CampaignApplication.findById(req.params.id);
  if (!application) throw httpError('Application not found.', 404);
  if (application.status !== 'PENDING') throw httpError('This application has already been reviewed.');

  const campaign = await Campaign.findById(application.campaign_id);
  if (!campaign) throw httpError('Campaign not found.', 404);

  const isAdmin = req.user.role === 'ADMIN';
  if (!isAdmin && !isCampaignOwner(campaign, req.user)) {
    throw httpError('You can only review applications for your own campaigns.', 403);
  }

  const note = String(req.body?.review_note || req.body?.note || '').slice(0, 1000);

  if (nextStatus === 'APPROVED') {
    const promoter = await User.findById(application.promoter_id).lean();
    if (!promoter || String(promoter.verification_status || '').toUpperCase() !== VERIFIED) {
      throw httpError('The promoter must be verified before this application can be approved.', 409);
    }

    const existingAssignment = await CampaignAssignment.findOne({
      campaign_id: campaign._id,
      promoter_id: application.promoter_id,
      status: 'ACTIVE'
    }).lean();
    if (existingAssignment) throw httpError('This promoter already has an active assignment for the campaign.');

    await reserveReward(campaign._id, campaign.fixed_reward);

    application.status = 'APPROVED';
    application.reviewed_by = req.user.id;
    application.reviewed_at = new Date();
    application.review_note = note;
    await application.save();

    const assignment = await CampaignAssignment.create({
      campaign_id: campaign._id,
      promoter_id: application.promoter_id,
      application_id: application._id,
      reserved_reward: Number(campaign.fixed_reward || 0),
      status: 'ACTIVE'
    });

    await recordEntry({
      type: 'REWARD_RESERVED',
      accountId: application.promoter_id,
      campaignId: campaign._id,
      applicationId: application._id,
      amount: Number(campaign.fixed_reward || 0),
      direction: 'RESERVE',
      notes: `Reward reserved on approval of application for "${campaign.title}"`,
      createdBy: req.user.id
    });

    await logAudit({
      actor: req.user,
      action: 'APPLICATION_APPROVED',
      entityType: 'CampaignApplication',
      entityId: application._id,
      metadata: { campaign_id: campaign._id, assignment_id: assignment._id },
      req
    });

    return res.json({ application, assignment });
  }

  application.status = 'REJECTED';
  application.reviewed_by = req.user.id;
  application.reviewed_at = new Date();
  application.review_note = note;
  await application.save();

  await logAudit({
    actor: req.user,
    action: 'APPLICATION_REJECTED',
    entityType: 'CampaignApplication',
    entityId: application._id,
    metadata: { campaign_id: campaign._id, note },
    req
  });

  return res.json({ application });
}

/* ------------------------------------------------------------------ */
/* Promotion submissions                                               */
/* ------------------------------------------------------------------ */

async function submitPromotion(req, res) {
  if (req.user.role !== 'PROMOTER') throw httpError('Only promoters can submit promotion proof.', 403);

  const campaignId = String(req.body?.campaign_id || '').trim();
  const assignmentId = String(req.body?.assignment_id || '').trim();
  const proofUrls = Array.isArray(req.body?.proof_urls)
    ? req.body.proof_urls.map(String).filter(Boolean).slice(0, 10)
    : String(req.body?.proof_url || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

  if (!campaignId) throw httpError('Campaign is required.');
  if (proofUrls.length === 0) throw httpError('Upload at least one proof image.');

  const campaign = await Campaign.findById(campaignId);
  if (!campaign) throw httpError('Campaign not found.', 404);
  if (!ACTIVE_CAMPAIGN_STATUSES.includes(campaign.status)) throw httpError('This campaign is not accepting submissions.');

  let assignment = null;
  if (assignmentId) {
    assignment = await CampaignAssignment.findById(assignmentId);
  } else {
    assignment = await CampaignAssignment.findOne({
      campaign_id: campaign._id,
      promoter_id: req.user.id,
      status: 'ACTIVE'
    });
  }

  if (!assignment || assignment.promoter_id !== req.user.id || assignment.status !== 'ACTIVE') {
    throw httpError('You need an active campaign assignment before submitting proof.', 403);
  }

  const existing = await PromotionSubmission.findOne({
    assignment_id: assignment._id,
    promoter_id: req.user.id,
    status: { $in: ['PENDING', 'APPROVED'] }
  }).lean();
  if (existing) throw httpError('A submission for this assignment is already pending or approved.');

  const submission = await PromotionSubmission.create({
    campaign_id: campaign._id,
    promoter_id: req.user.id,
    assignment_id: assignment._id,
    proof_urls: proofUrls,
    proof_notes: String(req.body?.proof_notes || req.body?.notes || '').slice(0, 3000),
    reward_amount: Number(assignment.reserved_reward || campaign.fixed_reward || 0),
    status: 'PENDING'
  });

  await logAudit({
    actor: req.user,
    action: 'SUBMISSION_CREATED',
    entityType: 'PromotionSubmission',
    entityId: submission._id,
    metadata: { campaign_id: campaign._id, assignment_id: assignment._id },
    req
  });

  res.status(201).json({ submission });
}

async function listMySubmissions(req, res) {
  const submissions = await PromotionSubmission.find({ promoter_id: req.user.id })
    .sort({ created_at: -1 })
    .lean();
  const campaigns = await Campaign.find({ _id: { $in: submissions.map((submission) => submission.campaign_id) } }).lean();
  const campaignMap = new Map(campaigns.map((campaign) => [campaign._id, campaign]));

  res.json(
    submissions.map((submission) => ({
      ...submission,
      campaign: serializeCampaign(campaignMap.get(submission.campaign_id))
    }))
  );
}

async function listSubmissionsForReview(req, res) {
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status).toUpperCase();

  if (req.user.role === 'BRAND') {
    const campaigns = await Campaign.find(OWNER_FILTER(req.user.id)).select('_id').lean();
    filter.campaign_id = { $in: campaigns.map((campaign) => campaign._id) };
  } else if (req.user.role !== 'ADMIN') {
    throw httpError('Access denied.', 403);
  }

  const submissions = await PromotionSubmission.find(filter).sort({ created_at: -1 }).lean();
  const [campaignDocs, promoters] = await Promise.all([
    Campaign.find({ _id: { $in: submissions.map((submission) => submission.campaign_id) } }).lean(),
    userMap(submissions.map((submission) => submission.promoter_id))
  ]);
  const campaignMap = new Map(campaignDocs.map((campaign) => [campaign._id, campaign]));

  res.json(
    submissions.map((submission) => ({
      ...submission,
      campaign: serializeCampaign(campaignMap.get(submission.campaign_id)),
      promoter: promoters.get(submission.promoter_id) || null
    }))
  );
}

async function reviewSubmission(req, res) {
  if (req.user.role !== 'ADMIN') throw httpError('Only NexusLink admins can approve promotion rewards.', 403);

  const nextStatus = String(req.body?.status || '').toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(nextStatus)) {
    throw httpError('Review status must be APPROVED or REJECTED.');
  }

  const submission = await PromotionSubmission.findById(req.params.id);
  if (!submission) throw httpError('Submission not found.', 404);
  if (submission.status !== 'PENDING') throw httpError('This submission has already been reviewed.');

  const campaign = await Campaign.findById(submission.campaign_id);
  if (!campaign) throw httpError('Campaign not found.', 404);

  const note = String(req.body?.review_note || req.body?.note || '').slice(0, 1000);

  if (nextStatus === 'REJECTED') {
    submission.status = 'REJECTED';
    submission.reviewed_by = req.user.id;
    submission.reviewed_at = new Date();
    submission.review_note = note;
    await submission.save();

    await logAudit({
      actor: req.user,
      action: 'SUBMISSION_REJECTED',
      entityType: 'PromotionSubmission',
      entityId: submission._id,
      metadata: { campaign_id: campaign._id, note },
      req
    });

    return res.json({ submission });
  }

  const reward = roundMoney(submission.reward_amount || campaign.fixed_reward || 0);
  await settleReward(campaign._id, reward);

  submission.status = 'APPROVED';
  submission.reviewed_by = req.user.id;
  submission.reviewed_at = new Date();
  submission.review_note = note;
  await submission.save();

  if (submission.assignment_id) {
    await CampaignAssignment.updateOne(
      { _id: submission.assignment_id },
      { $set: { status: 'COMPLETED', updated_at: new Date() } }
    );
  }

  await recordEntry({
    type: 'REWARD_APPROVED',
    accountId: submission.promoter_id,
    campaignId: campaign._id,
    submissionId: submission._id,
    amount: reward,
    direction: 'CREDIT',
    notes: `Fixed reward approved for "${campaign.title}"`,
    createdBy: req.user.id
  });

  await logAudit({
    actor: req.user,
    action: 'SUBMISSION_APPROVED',
    entityType: 'PromotionSubmission',
    entityId: submission._id,
    metadata: { campaign_id: campaign._id, reward },
    req
  });

  return res.json({ submission });
}

module.exports = {
  listBrandCampaigns,
  listAllCampaigns,
  createCampaign,
  fundCampaign,
  updateCampaign,
  updateCampaignStatus,
  listMarketplace,
  applyToCampaign,
  listMyAssignments,
  listApplicationsForReview,
  reviewApplication,
  submitPromotion,
  listMySubmissions,
  listSubmissionsForReview,
  reviewSubmission
};
