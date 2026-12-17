const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { ALL_ROLES } = require('../utils/constants');

function normalizeRole(role) {
  if (!role) return null;
  const normalized = String(role).trim().toUpperCase();
  return ALL_ROLES.includes(normalized) ? normalized : null;
}

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id || user._id,
      email: user.email,
      role: normalizeRole(user.role),
      name: user.name || ''
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function authenticate(req, _res, next) {
  const authHeader = req.headers['authorization'] || req.headers['x-access-token'];
  let token = null;

  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (typeof authHeader === 'string') {
    token = authHeader.trim();
  } else if (req.query && req.query.token) {
    token = String(req.query.token);
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      req.user = { ...decoded, role: normalizeRole(decoded.role) };
      if (!req.user.role) {
        req.user = null;
        req.tokenInvalid = true;
      }
    } catch {
      req.user = null;
      req.tokenInvalid = true;
    }
  } else {
    req.user = null;
  }

  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.tokenInvalid) {
      return res.status(401).json({ error: 'Invalid or expired authentication token. Please sign in again.' });
    }
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  return next();
}

function requireRole(roles = []) {
  const allowed = roles.map(normalizeRole).filter(Boolean);
  return (req, res, next) => {
    if (!req.user) {
      if (req.tokenInvalid) {
        return res.status(401).json({ error: 'Invalid or expired authentication token. Please sign in again.' });
      }
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    if (allowed.length > 0 && !allowed.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Role '${req.user.role}' is not authorized for this resource.`
      });
    }

    return next();
  };
}

module.exports = {
  generateToken,
  authenticate,
  requireAuth,
  requireRole,
  normalizeRole
};
