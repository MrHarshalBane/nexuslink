const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const BASE = (process.env.TEST_BASE_URL || `http://127.0.0.1:${process.env.PORT || 3000}`).replace(/\/$/, '');
const TIMEOUT_MS = 15000;

let passed = 0;
let failed = 0;
let skipped = 0;

function assert(condition, name, detail = '') {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed += 1;
    return true;
  }
  console.error(`[FAIL] ${name}${detail ? ` :: ${detail}` : ''}`);
  failed += 1;
  return false;
}

function skip(name, reason) {
  console.log(`[SKIP] ${name} :: ${reason}`);
  skipped += 1;
}

async function request(route, { method = 'GET', token, body, expectText = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(BASE + route, {
      method,
      signal: controller.signal,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await response.text();
    let data = null;
    if (!expectText) {
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }
    }
    return { status: response.status, headers: response.headers, data, text };
  } finally {
    clearTimeout(timer);
  }
}

async function login(label, email, password) {
  if (!email || !password) {
    skip(`${label} login and role checks`, `TEST_${label.toUpperCase()}_EMAIL / TEST_${label.toUpperCase()}_PASSWORD not set`);
    return null;
  }
  const response = await request('/api/auth/login', {
    method: 'POST',
    body: { email, password }
  });
  assert(response.status === 200 && response.data?.token, `${label} login`, `HTTP ${response.status}`);
  return response.data?.token || null;
}

async function run() {
  console.log('===============================================================');
  console.log(' NexusLink read-only API smoke suite');
  console.log(` Target: ${BASE}`);
  console.log('===============================================================\n');

  // Public endpoints
  const health = await request('/api/health');
  assert(
    health.status === 200 && health.data?.status === 'healthy' && health.data?.database === 'mongodb',
    'Health endpoint reports a healthy MongoDB-backed server',
    `HTTP ${health.status}`
  );

  const removedOverview = await request('/api/overview/metrics');
  assert(
    removedOverview.status === 404,
    'Removed overview metrics endpoint no longer exists',
    `HTTP ${removedOverview.status}`
  );

  const removedTopCampaigns = await request('/api/campaigns/top');
  assert(
    removedTopCampaigns.status === 404,
    'Removed public top-campaigns endpoint no longer exists',
    `HTTP ${removedTopCampaigns.status}`
  );

  // Authentication and authorization boundaries
  const anonymousMe = await request('/api/auth/me');
  assert(anonymousMe.status === 401, 'Protected profile rejects anonymous requests', `HTTP ${anonymousMe.status}`);

  const invalidTokenMe = await request('/api/auth/me', { token: 'invalid_token_for_test' });
  assert(invalidTokenMe.status === 401, 'Protected profile rejects a tampered token', `HTTP ${invalidTokenMe.status}`);

  const invalidRegistration = await request('/api/auth/register', {
    method: 'POST',
    body: {
      email: '',
      password: 'short',
      role: 'ADMIN',
      name: 'Invalid Probe'
    }
  });
  assert(
    invalidRegistration.status === 400,
    'Public registration validates required credentials and password length',
    `HTTP ${invalidRegistration.status}`
  );

  // Admin checks
  const adminToken = await login('admin', process.env.TEST_ADMIN_EMAIL, process.env.TEST_ADMIN_PASSWORD);
  if (adminToken) {
    const adminDashboard = await request('/api/admin/dashboard', { token: adminToken });
    assert(adminDashboard.status === 200, 'Admin dashboard loads', `HTTP ${adminDashboard.status}`);

    const adminLedger = await request('/api/admin/ledger', { token: adminToken });
    assert(
      adminLedger.status === 200 && Array.isArray(adminLedger.data),
      'Admin ledger returns an array',
      `HTTP ${adminLedger.status}`
    );

    const csv = await request('/api/admin/ledger/export-csv', { token: adminToken, expectText: true });
    assert(
      csv.status === 200 &&
        String(csv.headers.get('content-type') || '').includes('text/csv') &&
        csv.text.toLowerCase().includes('timestamp'),
      'Admin ledger CSV export streams CSV data',
      `HTTP ${csv.status}`
    );

    const anonymousCsv = await request('/api/admin/ledger/export-csv', { expectText: true });
    assert(anonymousCsv.status === 401, 'Ledger CSV export requires authentication', `HTTP ${anonymousCsv.status}`);

    const adminAudit = await request('/api/admin/audit-logs', { token: adminToken });
    assert(adminAudit.status === 200, 'Admin audit log loads', `HTTP ${adminAudit.status}`);
  }

  // Brand checks
  const brandToken = await login('brand', process.env.TEST_BRAND_EMAIL, process.env.TEST_BRAND_PASSWORD);
  if (brandToken) {
    const brandDashboard = await request('/api/brand/dashboard', { token: brandToken });
    assert(brandDashboard.status === 200, 'Brand dashboard loads', `HTTP ${brandDashboard.status}`);

    const brandCampaigns = await request('/api/brand/campaigns', { token: brandToken });
    assert(
      brandCampaigns.status === 200 && Array.isArray(brandCampaigns.data),
      'Brand campaign list returns an array',
      `HTTP ${brandCampaigns.status}`
    );
    assert(
      !JSON.stringify(brandCampaigns.data || []).includes('password_hash'),
      'Brand campaign response never leaks password hashes'
    );

    const brandToAdmin = await request('/api/admin/dashboard', { token: brandToken });
    assert(brandToAdmin.status === 403, 'Brand token cannot access admin endpoints', `HTTP ${brandToAdmin.status}`);
  }

  // Promoter checks
  const promoterToken = await login('promoter', process.env.TEST_PROMOTER_EMAIL, process.env.TEST_PROMOTER_PASSWORD);
  if (promoterToken) {
    const promoterDashboard = await request('/api/promoter/dashboard', { token: promoterToken });
    assert(promoterDashboard.status === 200, 'Promoter dashboard loads', `HTTP ${promoterDashboard.status}`);

    const marketplace = await request('/api/promoter/marketplace', { token: promoterToken });
    assert(
      marketplace.status === 200 && Array.isArray(marketplace.data),
      'Promoter marketplace returns an array',
      `HTTP ${marketplace.status}`
    );
    assert(
      (marketplace.data || []).every((campaign) => Number(campaign.fixed_reward) > 0),
      'Marketplace only exposes campaigns with a positive fixed reward'
    );

    const payouts = await request('/api/promoter/payouts', { token: promoterToken });
    assert(
      payouts.status === 200 && Array.isArray(payouts.data?.payouts),
      'Promoter payout history returns an array',
      `HTTP ${payouts.status}`
    );

    const promoterToAdmin = await request('/api/admin/dashboard', { token: promoterToken });
    assert(
      promoterToAdmin.status === 403,
      'Promoter token cannot access admin endpoints',
      `HTTP ${promoterToAdmin.status}`
    );
  }

  console.log('\n===============================================================');
  console.log(` TEST SUMMARY: ${passed} PASSED, ${failed} FAILED, ${skipped} SKIPPED`);
  console.log('===============================================================');

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('\nSmoke suite could not run:', err.message);
  console.error(`Is the server running at ${BASE}?`);
  process.exit(1);
});
