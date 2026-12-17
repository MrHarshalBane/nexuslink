const express = require('express');
const authRoutes = require('./auth.routes');
const brandRoutes = require('./brand.routes');
const promoterRoutes = require('./promoter.routes');
const adminRoutes = require('./admin.routes');
const commonRoutes = require('./common.routes');

const apiRouter = express.Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'healthy',
    version: '3.0.0',
    database: 'mongodb',
    protocol: 'NexusLink fixed-reward campaign engine',
    timestamp: new Date().toISOString()
  });
});

apiRouter.use(authRoutes);
apiRouter.use(brandRoutes);
apiRouter.use(promoterRoutes);
apiRouter.use(adminRoutes);
apiRouter.use(commonRoutes);

module.exports = apiRouter;
