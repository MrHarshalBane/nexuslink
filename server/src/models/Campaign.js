const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const { createSchemaOptions } = require('./baseOptions');

const CAMPAIGN_STATUSES = ['DRAFT', 'FUNDED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'EXHAUSTED'];

const campaignSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => uuidv4() },
    brand_id: { type: String, default: null, ref: 'User', index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    target_url: { type: String, required: true, trim: true },
    // Fixed reward paid to a promoter per approved promotion.
    fixed_reward: { type: Number, default: 0, min: 0 },
    total_slots: { type: Number, default: 0, min: 0 },
    approved_promotions: { type: Number, default: 0, min: 0 },
    // Funding + reservation accounting. remaining = total - reserved - paid.
    total_budget: { type: Number, default: 0, min: 0 },
    remaining_budget: { type: Number, default: 0, min: 0 },
    reserved_amount: { type: Number, default: 0, min: 0 },
    paid_amount: { type: Number, default: 0, min: 0 },
    geo_target: { type: [String], default: ['Global'] },
    community_niches: { type: [String], default: [] },
    status: { type: String, enum: CAMPAIGN_STATUSES, default: 'DRAFT', index: true },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
  },
  createSchemaOptions()
);

campaignSchema.index({ brand_id: 1, created_at: -1 });
campaignSchema.index({ status: 1, created_at: -1 });

campaignSchema.pre('save', function preSave() {
  this.updated_at = new Date();
});

module.exports = mongoose.model('Campaign', campaignSchema);
