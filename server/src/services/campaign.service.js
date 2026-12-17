const { Campaign } = require('../models');
const { roundMoney } = require('../utils/money');

const ACTIVE_STATUSES = ['ACTIVE', 'FUNDED'];

function budgetError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

/**
 * Atomically reserve a fixed reward from a campaign budget.
 * Prevents overspending even under concurrent approvals.
 */
async function reserveReward(campaignId, reward) {
  const amount = roundMoney(reward);
  if (amount <= 0) throw budgetError('Campaign reward is not configured.');

  const updated = await Campaign.findOneAndUpdate(
    {
      _id: campaignId,
      status: { $in: ACTIVE_STATUSES },
      $expr: {
        $and: [
          { $gte: ['$remaining_budget', amount] },
          {
            $or: [
              { $lte: ['$total_slots', 0] },
              {
                $lt: [
                  { $add: ['$approved_promotions', { $ceil: { $divide: ['$reserved_amount', amount] } }] },
                  '$total_slots'
                ]
              }
            ]
          }
        ]
      }
    },
    { $inc: { remaining_budget: -amount, reserved_amount: amount } },
    { new: true }
  );

  if (!updated) {
    throw budgetError('Campaign does not have enough unreserved budget to assign this promoter.', 409);
  }
  return updated;
}

/**
 * Release a reservation back to the campaign budget (cancellation / rejection).
 */
async function releaseReward(campaignId, reward) {
  const amount = roundMoney(reward);
  if (amount <= 0) return null;

  return Campaign.findOneAndUpdate(
    { _id: campaignId, reserved_amount: { $gte: amount } },
    { $inc: { remaining_budget: amount, reserved_amount: -amount } },
    { new: true }
  );
}

/**
 * Convert a reservation into a paid reward after an approved promotion.
 */
async function settleReward(campaignId, reward) {
  const amount = roundMoney(reward);
  if (amount <= 0) throw budgetError('Campaign reward is not configured.');

  const updated = await Campaign.findOneAndUpdate(
    { _id: campaignId, reserved_amount: { $gte: amount } },
    {
      $inc: {
        reserved_amount: -amount,
        paid_amount: amount,
        approved_promotions: 1
      }
    },
    { new: true }
  );

  if (!updated) {
    throw budgetError('Campaign reservation is missing or already settled.', 409);
  }

  if (
    Number(updated.remaining_budget) <= 0 &&
    Number(updated.reserved_amount) <= 0 &&
    updated.status !== 'COMPLETED'
  ) {
    await Campaign.updateOne({ _id: campaignId }, { $set: { status: 'COMPLETED' } });
  }

  return updated;
}

function publicCampaignView(campaign, extras = {}) {
  if (!campaign) return null;
  const obj = typeof campaign.toObject === 'function' ? campaign.toObject() : { ...campaign };
  // Mongoose toObject() applies the shared id transform, while lean() queries
  // keep _id. Expose both keys so every endpoint serializes consistently.
  if (obj._id && !obj.id) obj.id = obj._id;
  if (obj.id && !obj._id) obj._id = obj.id;
  delete obj.client_id;
  delete obj.cost_per_click;
  obj.brand_id = obj.brand_id || null;
  obj.fixed_reward = Number(obj.fixed_reward || 0);
  obj.remaining_budget = Number(obj.remaining_budget || 0);
  obj.reserved_amount = Number(obj.reserved_amount || 0);
  obj.paid_amount = Number(obj.paid_amount || 0);
  obj.total_budget = Number(obj.total_budget || 0);
  obj.approved_promotions = Number(obj.approved_promotions || 0);
  obj.total_slots = Number(obj.total_slots || 0);
  obj.status = String(obj.status || 'DRAFT').toUpperCase();
  return { ...obj, ...extras };
}

module.exports = { reserveReward, releaseReward, settleReward, publicCampaignView, ACTIVE_STATUSES };
