const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const { createSchemaOptions } = require('./baseOptions');

const SUBMISSION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

const promotionSubmissionSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => uuidv4() },
    campaign_id: { type: String, required: true, ref: 'Campaign', index: true },
    promoter_id: { type: String, required: true, ref: 'User', index: true },
    assignment_id: { type: String, default: null, ref: 'CampaignAssignment', index: true },
    proof_urls: { type: [String], default: [] },
    proof_notes: { type: String, default: '' },
    status: { type: String, enum: SUBMISSION_STATUSES, default: 'PENDING', index: true },
    reward_amount: { type: Number, default: 0, min: 0 },
    reviewed_by: { type: String, default: null, ref: 'User' },
    reviewed_at: { type: Date, default: null },
    review_note: { type: String, default: '' },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
  },
  createSchemaOptions()
);

promotionSubmissionSchema.index({ promoter_id: 1, created_at: -1 });
promotionSubmissionSchema.index({ status: 1, created_at: -1 });

promotionSubmissionSchema.pre('save', function preSave() {
  this.updated_at = new Date();
});

module.exports = mongoose.model('PromotionSubmission', promotionSubmissionSchema);
