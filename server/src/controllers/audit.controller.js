const { AuditLog } = require('../models');

async function listAuditLogs(req, res) {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Only NexusLink admins can view audit logs.' });
  }

  const filter = {};
  if (req.query.action) filter.action = String(req.query.action);
  if (req.query.entity_type) filter.entity_type = String(req.query.entity_type);
  if (req.query.entity_id) filter.entity_id = String(req.query.entity_id);

  const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit || '100', 10) || 100));

  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort({ created_at: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter)
  ]);

  res.json({ logs, total, page, limit });
}

module.exports = { listAuditLogs };
