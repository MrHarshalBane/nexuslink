const { AuditLog } = require('../models');

function clientIp(req) {
  if (!req) return '';
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || '';
}

async function logAudit({ actor, action, entityType = '', entityId = '', metadata = {}, req = null }) {
  try {
    await AuditLog.create({
      actor_id: actor?.id || actor?._id || null,
      actor_email: actor?.email || '',
      actor_role: actor?.role || '',
      action,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : '',
      metadata,
      ip_address: clientIp(req)
    });
  } catch (err) {
    console.error('[Audit] Failed to record audit entry:', err.message);
  }
}

module.exports = { logAudit };
