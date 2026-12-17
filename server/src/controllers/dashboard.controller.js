const {
  User,
  Campaign,
  CampaignApplication,
  CampaignAssignment,
  PromotionSubmission,
  PayoutRequest
} = require('../models');
const { computePromoterEarnings } = require('../services/earnings.service');

const OWNER_FILTER = (userId) => ({ brand_id: userId });

function sumField(rows, field) {
  return rows.reduce((total, row) => total + Number(row[field] || 0), 0);
}

async function brandDashboard(req, res) {
  const campaigns = await Campaign.find(OWNER_FILTER(req.user.id)).lean();
  const campaignIds = campaigns.map((campaign) => campaign._id);

  const [applications, submissions, assignments] = await Promise.all([
    CampaignApplication.find({ campaign_id: { $in: campaignIds } }).select('status').lean(),
    PromotionSubmission.find({ campaign_id: { $in: campaignIds } }).select('status').lean(),
    CampaignAssignment.find({ campaign_id: { $in: campaignIds } }).select('promoter_id status').lean()
  ]);

  res.json({
    campaigns: campaigns.length,
    activeCampaigns: campaigns.filter((campaign) => ['ACTIVE', 'FUNDED'].includes(campaign.status)).length,
    totalFunded: sumField(campaigns, 'total_budget'),
    totalReserved: sumField(campaigns, 'reserved_amount'),
    totalPaid: sumField(campaigns, 'paid_amount'),
    totalPromoters: new Set(assignments.map((assignment) => assignment.promoter_id)).size,
    applications: applyCounts(countStatus(applications)),
    submissions: applyCounts(countStatus(submissions))
  });
}

async function promoterDashboard(req, res) {
  const user = await User.findById(req.user.id).select('verification_status upi_id').lean();
  const [earnings, applications, submissions, assignments, marketplaceCount] = await Promise.all([
    computePromoterEarnings(req.user.id),
    CampaignApplication.find({ promoter_id: req.user.id }).select('status').lean(),
    PromotionSubmission.find({ promoter_id: req.user.id }).select('status').lean(),
    CampaignAssignment.countDocuments({ promoter_id: req.user.id, status: 'ACTIVE' }),
    Campaign.countDocuments({
      status: { $in: ['ACTIVE', 'FUNDED'] },
      fixed_reward: { $gt: 0 },
      remaining_budget: { $gt: 0 }
    })
  ]);

  res.json({
    ...earnings,
    activeAssignments: assignments,
    verificationStatus: String(user?.verification_status || 'NOT_SUBMITTED').toUpperCase(),
    upiId: user?.upi_id || '',
    marketplaceCampaigns: marketplaceCount,
    applications: applyCounts(countStatus(applications)),
    submissions: applyCounts(countStatus(submissions))
  });
}

async function adminDashboard(req, res) {
  const [
    brands,
    promoters,
    admins,
    campaigns,
    pendingVerifications,
    pendingApplications,
    pendingSubmissions,
    pendingPayouts,
    approvedRewards
  ] = await Promise.all([
    User.countDocuments({ role: 'BRAND' }),
    User.countDocuments({ role: 'PROMOTER' }),
    User.countDocuments({ role: 'ADMIN' }),
    Campaign.find().select('status total_budget reserved_amount paid_amount').lean(),
    User.countDocuments({ role: 'PROMOTER', verification_status: 'PENDING' }),
    CampaignApplication.countDocuments({ status: 'PENDING' }),
    PromotionSubmission.countDocuments({ status: 'PENDING' }),
    PayoutRequest.countDocuments({ status: { $in: ['REQUESTED', 'APPROVED'] } }),
    PromotionSubmission.aggregate([
      { $match: { status: 'APPROVED' } },
      { $group: { _id: null, total: { $sum: '$reward_amount' } } }
    ])
  ]);

  res.json({
    brands,
    promoters,
    admins,
    campaigns: campaigns.length,
    activeCampaigns: campaigns.filter((campaign) => ['ACTIVE', 'FUNDED'].includes(campaign.status)).length,
    totalFunded: sumField(campaigns, 'total_budget'),
    totalReserved: sumField(campaigns, 'reserved_amount'),
    totalPaid: sumField(campaigns, 'paid_amount'),
    approvedRewards: Number(approvedRewards[0]?.total || 0),
    pendingVerifications,
    pendingApplications,
    pendingSubmissions,
    pendingPayouts
  });
}

function countStatus(rows) {
  return rows.reduce((acc, row) => {
    acc[row.status] = (acc[row.status] || 0) + 1;
    return acc;
  }, {});
}

function applyCounts(counts) {
  return {
    pending: counts.PENDING || 0,
    approved: counts.APPROVED || 0,
    rejected: counts.REJECTED || 0,
    total: Object.values(counts).reduce((total, value) => total + value, 0)
  };
}

module.exports = { brandDashboard, promoterDashboard, adminDashboard };
