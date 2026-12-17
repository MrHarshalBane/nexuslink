const { FinancialLedger } = require('../models');
const { roundMoney } = require('../utils/money');

async function recordEntry({
  type,
  accountId = null,
  campaignId = null,
  submissionId = null,
  payoutId = null,
  applicationId = null,
  amount,
  direction = '',
  notes = '',
  createdBy = null,
  metadata = {}
}) {
  const value = roundMoney(amount);
  if (!Number.isFinite(value) || value < 0) {
    throw Object.assign(new Error('Invalid ledger amount'), { status: 400 });
  }

  return FinancialLedger.create({
    transaction_type: type,
    account_id: accountId,
    campaign_id: campaignId,
    submission_id: submissionId,
    payout_id: payoutId,
    application_id: applicationId,
    amount: value,
    direction,
    notes,
    created_by: createdBy,
    metadata
  });
}

module.exports = { recordEntry };
