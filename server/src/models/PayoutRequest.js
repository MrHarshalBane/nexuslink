const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const { createSchemaOptions } = require('./baseOptions');

const PAYOUT_STATUSES = ['REQUESTED', 'APPROVED', 'PAID', 'REJECTED'];

const payoutRequestSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => uuidv4() },
    user_id: { type: String, required: true, ref: 'User', index: true },
    amount: { type: Number, required: true, min: 0.01 },
    // Snapshot of the UPI ID the promoter asked to be paid to.
    upi_id: { type: String, required: true, trim: true },
    status: { type: String, enum: PAYOUT_STATUSES, default: 'REQUESTED', index: true },
    reviewed_by: { type: String, default: null, ref: 'User' },
    reviewed_at: { type: Date, default: null },
    paid_by: { type: String, default: null, ref: 'User' },
    paid_at: { type: Date, default: null },
    transaction_reference: { type: String, default: '' },
    admin_note: { type: String, default: '' },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
  },
  createSchemaOptions()
);

payoutRequestSchema.index({ status: 1, created_at: -1 });
payoutRequestSchema.index({ user_id: 1, created_at: -1 });

payoutRequestSchema.pre('save', function preSave() {
  this.updated_at = new Date();
});

module.exports = mongoose.model('PayoutRequest', payoutRequestSchema);
