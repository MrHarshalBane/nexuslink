const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireRole } = require('../middleware/auth');
const campaignController = require('../controllers/campaign.controller');
const dashboardController = require('../controllers/dashboard.controller');
const verificationController = require('../controllers/verification.controller');
const payoutController = require('../controllers/payout.controller');

const router = express.Router();

router.get('/promoter/dashboard', requireRole(['PROMOTER']), asyncHandler(dashboardController.promoterDashboard));

router.get('/promoter/marketplace', requireRole(['PROMOTER']), asyncHandler(campaignController.listMarketplace));
router.post('/promoter/campaigns/:id/apply', requireRole(['PROMOTER']), asyncHandler(campaignController.applyToCampaign));
router.get('/promoter/assignments', requireRole(['PROMOTER']), asyncHandler(campaignController.listMyAssignments));

router.get('/promoter/submissions', requireRole(['PROMOTER']), asyncHandler(campaignController.listMySubmissions));
router.post('/promoter/submissions', requireRole(['PROMOTER']), asyncHandler(campaignController.submitPromotion));

router.post('/promoter/verification', requireRole(['PROMOTER']), asyncHandler(verificationController.submitVerification));

router.get('/promoter/payouts', requireRole(['PROMOTER']), asyncHandler(payoutController.listMyPayouts));
router.post('/promoter/payouts', requireRole(['PROMOTER']), asyncHandler(payoutController.requestPayout));

module.exports = router;
