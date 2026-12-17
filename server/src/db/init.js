const { connectDatabase, disconnectDatabase } = require('../config/db');
const models = require('../models');

async function initDatabase({ closeConnection = false } = {}) {
  await connectDatabase();
  await Promise.all(Object.values(models).map((Model) => Model.createIndexes()));
  console.log('[DB Init] MongoDB connected and indexes synchronized.');
  if (closeConnection) {
    await disconnectDatabase();
  }
}

if (require.main === module) {
  initDatabase({ closeConnection: true }).catch((err) => {
    console.error('[DB Init Error]', err);
    process.exit(1);
  });
}

module.exports = { initDatabase };
