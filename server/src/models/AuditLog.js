const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const { createSchemaOptions } = require('./baseOptions');

const auditLogSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => uuidv4() },
    actor_id: { type: String, default: null, ref: 'User', index: true },
    actor_email: { type: String, default: '' },
    actor_role: { type: String, default: '' },
    action: { type: String, required: true, index: true },
    entity_type: { type: String, default: '', index: true },
    entity_id: { type: String, default: '', index: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip_address: { type: String, default: '' },
    created_at: { type: Date, default: Date.now, index: true }
  },
  createSchemaOptions()
);

auditLogSchema.index({ created_at: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
