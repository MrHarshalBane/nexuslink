const { User } = require('../models');
const { logAudit } = require('../services/audit.service');
const { sanitizeUser } = require('./auth.controller');

function httpError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function splitList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function canonical(status) {
  return String(status || '').toUpperCase();
}

async function submitVerification(req, res) {
  if (req.user.role !== 'PROMOTER') throw httpError('Only promoters can submit verification proof.', 403);

  const user = await User.findById(req.user.id);
  if (!user) throw httpError('Promoter account not found.', 404);

  const channels = splitList(req.body?.verification_channels ?? req.body?.channels);
  const screenshots = Array.isArray(req.body?.verification_screenshots ?? req.body?.screenshots)
    ? (req.body.verification_screenshots || req.body.screenshots).map(String).filter(Boolean).slice(0, 10)
    : [];

  if (channels.length === 0) throw httpError('Add at least one social media account or group.');
  if (screenshots.length === 0) throw httpError('Upload at least one proof screenshot.');

  if (req.body?.upi_id !== undefined && String(req.body.upi_id).trim()) {
    const upi = String(req.body.upi_id).trim();
    if (!/^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/.test(upi)) {
      throw httpError('Enter a valid UPI ID (example: name@bank).');
    }
    user.upi_id = upi;
  }

  const current = canonical(user.verification_status);
  user.verification_channels = channels;
  user.verification_screenshots = screenshots;
  user.verification_notes = String(req.body?.verification_notes ?? req.body?.notes ?? '').slice(0, 3000);
  user.verification_submitted_at = new Date();
  if (current !== 'APPROVED') {
    user.verification_status = 'PENDING';
    user.review_note = '';
  }
  await user.save();

  await logAudit({
    actor: req.user,
    action: 'VERIFICATION_SUBMITTED',
    entityType: 'User',
    entityId: user._id,
    metadata: { channels, screenshots: screenshots.length },
    req
  });

  res.json({ user: sanitizeUser(user) });
}

async function listVerifications(req, res) {
  if (req.user.role !== 'ADMIN') throw httpError('Only NexusLink admins can review verifications.', 403);

  const filter = { role: 'PROMOTER' };
  if (req.query.status) filter.verification_status = String(req.query.status).toUpperCase();

  const promoters = await User.find(filter)
    .select('-password_hash')
    .sort({ verification_submitted_at: -1, created_at: -1 })
    .lean();
  res.json(promoters.map((promoter) => sanitizeUser(promoter)));
}

async function reviewVerification(req, res) {
  if (req.user.role !== 'ADMIN') throw httpError('Only NexusLink admins can review verifications.', 403);

  const status = String(req.body?.status || '').toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(status)) {
    throw httpError('Review status must be APPROVED or REJECTED.');
  }

  const promoter = await User.findById(req.params.id);
  if (!promoter) throw httpError('Promoter not found.', 404);
  if (canonical(promoter.role) !== 'PROMOTER') throw httpError('This user is not a promoter.');

  const note = String(req.body?.review_note || req.body?.note || '').slice(0, 1000);
  promoter.verification_status = status;
  promoter.review_note = note;
  promoter.reviewed_by = req.user.id;
  promoter.reviewed_at = new Date();
  await promoter.save();

  await logAudit({
    actor: req.user,
    action: status === 'APPROVED' ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED',
    entityType: 'User',
    entityId: promoter._id,
    metadata: { note },
    req
  });

  res.json({ user: sanitizeUser(promoter) });
}

module.exports = { submitVerification, listVerifications, reviewVerification };
