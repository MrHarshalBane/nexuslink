const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const { createSchemaOptions } = require('./baseOptions');

const ASSIGNMENT_STATUSES = ['ACTIVE', 'COMPLETED', 'CANCELLED'];

const campaignAssignmentSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => uuidv4() },
    campaign_id: { type: String, required: true, ref: 'Campaign', index: true },
    promoter_id: { type: String, required: true, ref: 'User', index: true },
    application_id: { type: String, default: null, ref: 'CampaignApplication' },
    reserved_reward: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ASSIGNMENT_STATUSES, default: 'ACTIVE', index: true },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
  },
  createSchemaOptions()
);

campaignAssignmentSchema.index({ campaign_id: 1, promoter_id: 1 }, { unique: true });
campaignAssignmentSchema.index({ status: 1, created_at: -1 });

campaignAssignmentSchema.pre('save', function preSave() {
  this.updated_at = new Date();
});

module.exports = mongoose.model('CampaignAssignment', campaignAssignmentSchema);
