const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireRole } = require('../middleware/auth');
const campaignController = require('../controllers/campaign.controller');
const dashboardController = require('../controllers/dashboard.controller');

const router = express.Router();

router.get('/brand/dashboard', requireRole(['BRAND']), asyncHandler(dashboardController.brandDashboard));

router.get('/brand/campaigns', requireRole(['BRAND']), asyncHandler(campaignController.listBrandCampaigns));
router.post('/brand/campaigns', requireRole(['BRAND']), asyncHandler(campaignController.createCampaign));
router.patch('/brand/campaigns/:id', requireRole(['BRAND']), asyncHandler(campaignController.updateCampaign));
router.post('/brand/campaigns/:id/fund', requireRole(['BRAND']), asyncHandler(campaignController.fundCampaign));
router.post('/brand/campaigns/:id/status', requireRole(['BRAND']), asyncHandler(campaignController.updateCampaignStatus));

router.get('/brand/applications', requireRole(['BRAND']), asyncHandler(campaignController.listApplicationsForReview));
router.post('/brand/applications/:id/review', requireRole(['BRAND']), asyncHandler(campaignController.reviewApplication));

router.get('/brand/submissions', requireRole(['BRAND']), asyncHandler(campaignController.listSubmissionsForReview));

module.exports = router;
