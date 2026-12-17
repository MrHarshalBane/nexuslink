const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const { createSchemaOptions } = require('./baseOptions');

const TRANSACTION_TYPES = [
  'CAMPAIGN_FUNDED',
  'REWARD_RESERVED',
  'RESERVATION_RELEASED',
  'REWARD_APPROVED',
  'PAYOUT_REQUESTED',
  'PAYOUT_PAID',
  'PAYOUT_REJECTED',
  'ADJUSTMENT'
];

const financialLedgerSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => uuidv4() },
    transaction_type: { type: String, required: true, enum: TRANSACTION_TYPES, index: true },
    account_id: { type: String, default: null, ref: 'User', index: true },
    campaign_id: { type: String, default: null, ref: 'Campaign', index: true },
    submission_id: { type: String, default: null, ref: 'PromotionSubmission', index: true },
    payout_id: { type: String, default: null, ref: 'PayoutRequest', index: true },
    application_id: { type: String, default: null, ref: 'CampaignApplication' },
    amount: { type: Number, required: true },
    direction: { type: String, enum: ['CREDIT', 'DEBIT', 'RESERVE', 'RELEASE', ''], default: '' },
    notes: { type: String, default: '' },
    created_by: { type: String, default: null, ref: 'User' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true }
  },
  createSchemaOptions()
);

financialLedgerSchema.index({ transaction_type: 1, timestamp: -1 });
financialLedgerSchema.index({ account_id: 1, timestamp: -1 });

module.exports = mongoose.model('FinancialLedger', financialLedgerSchema);
