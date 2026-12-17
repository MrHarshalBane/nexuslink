const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const { createSchemaOptions } = require('./baseOptions');

// Canonical roles. Existing documents with historical role values remain in
// MongoDB untouched, but only these three roles can authenticate.
const ROLE_VALUES = ['BRAND', 'PROMOTER', 'ADMIN'];

const userSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => uuidv4() },
    email: { type: String, required: true, unique: true, trim: true },
    password_hash: { type: String, required: true },
    role: { type: String, enum: ROLE_VALUES, default: 'PROMOTER', index: true },
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    company_name: { type: String, default: '' },
    upi_id: { type: String, default: '' },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
    suspended_reason: { type: String, default: '' },
    last_login: { type: Date, default: null },
    country: { type: String, default: 'Global' },
    community_types: { type: [String], default: [] },
    verification_status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'NOT_SUBMITTED'],
      default: 'NOT_SUBMITTED',
      index: true
    },
    verification_notes: { type: String, default: '' },
    verification_channels: { type: [String], default: [] },
    verification_screenshots: { type: [String], default: [] },
    review_note: { type: String, default: '' },
    reviewed_by: { type: String, default: null },
    reviewed_at: { type: Date, default: null },
    verification_submitted_at: { type: Date, default: null },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
  },
  createSchemaOptions()
);

userSchema.pre('save', function preSave() {
  this.updated_at = new Date();
});

module.exports = mongoose.model('User', userSchema);
