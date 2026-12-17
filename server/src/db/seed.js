const bcrypt = require('bcryptjs');
const { connectDatabase, disconnectDatabase } = require('../config/db');
const { User } = require('../models');

function cleanEmail(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * Safe bootstrap.
 *
 * - Never deletes or rewrites existing users/campaigns/records.
 * - Creates an admin account only when one does not already exist and credentials
 *   are supplied through environment variables.
 */
async function seedDatabase({ closeConnection = false } = {}) {
  await connectDatabase();

  const adminEmail = cleanEmail(process.env.ADMIN_EMAIL || process.env.SEED_ADMIN_EMAIL);
  const adminPassword = String(process.env.ADMIN_PASSWORD || process.env.SEED_ADMIN_PASSWORD || '');

  if (!adminEmail || !adminPassword) {
    console.log('[Bootstrap] ADMIN_EMAIL / ADMIN_PASSWORD not set. Skipping admin bootstrap.');
    if (closeConnection) await disconnectDatabase();
    return;
  }

  if (adminPassword.length < 8) {
    console.error('[Bootstrap] ADMIN_PASSWORD must be at least 8 characters. Skipping admin bootstrap.');
    if (closeConnection) await disconnectDatabase();
    return;
  }

  const existing = await User.findOne({ email: adminEmail });
  if (existing) {
    console.log(`[Bootstrap] Admin account already exists for ${adminEmail}. No changes made.`);
    if (closeConnection) await disconnectDatabase();
    return;
  }

  const password_hash = await bcrypt.hash(adminPassword, 10);
  await User.create({
    email: adminEmail,
    password_hash,
    role: 'ADMIN',
    name: 'NexusLink Admin',
    status: 'ACTIVE',
    verification_status: 'NOT_SUBMITTED'
  });

  console.log(`[Bootstrap] Created admin account: ${adminEmail}`);
  if (closeConnection) await disconnectDatabase();
}

if (require.main === module) {
  seedDatabase({ closeConnection: true }).catch((err) => {
    console.error('[Bootstrap Error]', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
