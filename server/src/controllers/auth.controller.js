const bcrypt = require('bcryptjs');
const { User } = require('../models');
const { generateToken, normalizeRole } = require('../middleware/auth');
const { logAudit } = require('../services/audit.service');

const PUBLIC_ROLES = ['BRAND', 'PROMOTER'];

function canonicalVerificationStatus(status) {
  if (!status) return 'NOT_SUBMITTED';
  return String(status).toUpperCase();
}

function canonicalStatus(status) {
  return String(status || 'ACTIVE').toUpperCase();
}

function sanitizeUser(user) {
  if (!user) return null;
  const obj = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete obj.password_hash;
  delete obj.passwordHash;

  if (obj._id && !obj.id) {
    obj.id = obj._id;
  }
  delete obj._id;

  obj.role = normalizeRole(obj.role);
  obj.status = canonicalStatus(obj.status);
  obj.verification_status = canonicalVerificationStatus(obj.verification_status);
  return obj;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function splitList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

async function login(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = await User.findOne({ email: normalizeEmail(email) });
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (canonicalStatus(user.status) === 'SUSPENDED') {
    return res.status(403).json({ error: 'This account has been suspended. Contact NexusLink support.' });
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  if (!normalizeRole(user.role)) {
    return res.status(403).json({ error: 'This account uses an unsupported legacy role. Contact NexusLink support.' });
  }

  user.last_login = new Date();
  await user.save();

  const safeUser = sanitizeUser(user);
  const token = generateToken(safeUser);

  await logAudit({
    actor: safeUser,
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: safeUser.id,
    req
  });

  return res.json({ success: true, user: safeUser, token });
}

async function register(req, res) {
  const body = req.body || {};
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  // Never trust frontend role values. Public registration is limited to BRAND/PROMOTER.
  const requestedRole = normalizeRole(body.role);
  const assignedRole = PUBLIC_ROLES.includes(requestedRole) ? requestedRole : 'PROMOTER';

  const existing = await User.findOne({ email }).select('_id').lean();
  if (existing) {
    return res.status(400).json({ error: 'Email already registered. Please sign in.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const communities = splitList(body.community_types || body.communities);

  const created = await User.create({
    email,
    password_hash: passwordHash,
    role: assignedRole,
    name: String(body.name || '').trim() || email.split('@')[0],
    phone: String(body.phone || '').trim(),
    company_name: assignedRole === 'BRAND' ? String(body.company_name || '').trim() : '',
    upi_id: assignedRole === 'PROMOTER' ? String(body.upi_id || '').trim() : '',
    country: String(body.country || 'Global').trim(),
    community_types: communities,
    verification_status: assignedRole === 'PROMOTER' ? 'PENDING' : 'NOT_SUBMITTED'
  });

  const safeUser = sanitizeUser(created);
  const token = generateToken(safeUser);

  await logAudit({
    actor: safeUser,
    action: 'AUTH_REGISTER',
    entityType: 'User',
    entityId: safeUser.id,
    metadata: { role: assignedRole },
    req
  });

  return res.json({ success: true, user: safeUser, token });
}

async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }
  return res.json({ user: sanitizeUser(user) });
}

async function updateProfile(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const body = req.body || {};
  if (body.name !== undefined) user.name = String(body.name || '').trim().slice(0, 120);
  if (body.phone !== undefined) user.phone = String(body.phone || '').trim().slice(0, 30);
  if (body.country !== undefined) user.country = String(body.country || '').trim().slice(0, 80) || 'Global';
  if (body.company_name !== undefined) user.company_name = String(body.company_name || '').trim().slice(0, 160);
  if (body.upi_id !== undefined) {
    const upi = String(body.upi_id || '').trim();
    if (upi && !/^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/.test(upi)) {
      return res.status(400).json({ error: 'Enter a valid UPI ID (example: name@bank).' });
    }
    user.upi_id = upi;
  }
  if (body.community_types !== undefined) {
    user.community_types = splitList(body.community_types);
  }

  await user.save();
  await logAudit({
    actor: req.user,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: user._id,
    metadata: { fields: Object.keys(body) },
    req
  });

  return res.json({ user: sanitizeUser(user) });
}

module.exports = {
  login,
  register,
  me,
  updateProfile,
  sanitizeUser
};
