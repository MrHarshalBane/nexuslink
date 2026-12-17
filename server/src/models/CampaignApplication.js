const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const { createSchemaOptions } = require('./baseOptions');

const APPLICATION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'];

const campaignApplicationSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => uuidv4() },
    campaign_id: { type: String, required: true, ref: 'Campaign', index: true },
    promoter_id: { type: String, required: true, ref: 'User', index: true },
    status: { type: String, enum: APPLICATION_STATUSES, default: 'PENDING', index: true },
    note: { type: String, default: '' },
    reviewed_by: { type: String, default: null, ref: 'User' },
    reviewed_at: { type: Date, default: null },
    review_note: { type: String, default: '' },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
  },
  createSchemaOptions()
);

campaignApplicationSchema.index({ campaign_id: 1, promoter_id: 1 }, { unique: true });
campaignApplicationSchema.index({ status: 1, created_at: -1 });

campaignApplicationSchema.pre('save', function preSave() {
  this.updated_at = new Date();
});

module.exports = mongoose.model('CampaignApplication', campaignApplicationSchema);
