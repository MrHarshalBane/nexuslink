const env = require('./config/env');
const { disconnectDatabase } = require('./config/db');
const { initDatabase } = require('./db/init');
const { seedDatabase } = require('./db/seed');
const app = require('./app');

let server = null;

async function start() {
  try {
    await initDatabase();

    // Never seed demo data automatically. Only an explicit bootstrap run creates
    // an admin account from ADMIN_EMAIL / ADMIN_PASSWORD.
    if (env.seedOnStart) {
      await seedDatabase();
    }

    server = app.listen(env.port, () => {
      console.log(`[NexusLink] MongoDB connected & server listening on port ${env.port} (${env.nodeEnv})`);
      console.log('[NexusLink] Fixed-reward campaign engine ready.');
    });
  } catch (err) {
    console.error('[NexusLink Startup Error] Failed to initialize MongoDB or start server:', err.message);
    console.error('Ensure MongoDB is running and check MONGODB_URI in server/.env');
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n[NexusLink] Received ${signal}, shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
