const { PromotionSubmission, PayoutRequest, CampaignApplication, CampaignAssignment } = require('../models');
const { roundMoney } = require('../utils/money');

async function computePromoterEarnings(promoterId) {
  const [approvedAgg, paidAgg, pendingAgg, pendingApplications, activeAssignments] = await Promise.all([
    PromotionSubmission.aggregate([
      { $match: { promoter_id: promoterId, status: 'APPROVED' } },
      { $group: { _id: null, total: { $sum: '$reward_amount' } } }
    ]),
    PayoutRequest.aggregate([
      { $match: { user_id: promoterId, status: 'PAID' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]),
    PayoutRequest.aggregate([
      { $match: { user_id: promoterId, status: { $in: ['REQUESTED', 'APPROVED'] } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]),
    CampaignApplication.countDocuments({ promoter_id: promoterId, status: 'PENDING' }),
    CampaignAssignment.countDocuments({ promoter_id: promoterId, status: 'ACTIVE' })
  ]);

  const approved = roundMoney(approvedAgg[0]?.total || 0);
  const paid = roundMoney(paidAgg[0]?.total || 0);
  const pendingPayouts = roundMoney(pendingAgg[0]?.total || 0);
  const available = roundMoney(Math.max(0, approved - paid - pendingPayouts));

  return {
    approvedEarnings: approved,
    paidEarnings: paid,
    pendingPayouts,
    availableBalance: available,
    pendingApplications,
    activeAssignments
  };
}

module.exports = { computePromoterEarnings };
