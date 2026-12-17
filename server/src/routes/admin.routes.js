const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireRole } = require('../middleware/auth');
const campaignController = require('../controllers/campaign.controller');
const dashboardController = require('../controllers/dashboard.controller');
const verificationController = require('../controllers/verification.controller');
const payoutController = require('../controllers/payout.controller');
const auditController = require('../controllers/audit.controller');
const adminController = require('../controllers/admin.controller');

const router = express.Router();
const adminOnly = requireRole(['ADMIN']);

router.get('/admin/dashboard', adminOnly, asyncHandler(dashboardController.adminDashboard));

router.get('/admin/campaigns', adminOnly, asyncHandler(campaignController.listAllCampaigns));
router.patch('/admin/campaigns/:id', adminOnly, asyncHandler(campaignController.updateCampaign));
router.post('/admin/campaigns/:id/status', adminOnly, asyncHandler(campaignController.updateCampaignStatus));

router.get('/admin/promoters', adminOnly, asyncHandler(verificationController.listVerifications));
router.post('/admin/promoters/:id/review', adminOnly, asyncHandler(verificationController.reviewVerification));

router.get('/admin/applications', adminOnly, asyncHandler(campaignController.listApplicationsForReview));
router.post('/admin/applications/:id/review', adminOnly, asyncHandler(campaignController.reviewApplication));

router.get('/admin/submissions', adminOnly, asyncHandler(campaignController.listSubmissionsForReview));
router.post('/admin/submissions/:id/review', adminOnly, asyncHandler(campaignController.reviewSubmission));

router.get('/admin/payouts', adminOnly, asyncHandler(payoutController.listAllPayouts));
router.post('/admin/payouts/:id/resolve', adminOnly, asyncHandler(payoutController.resolvePayout));

router.get('/admin/audit-logs', adminOnly, asyncHandler(auditController.listAuditLogs));
router.get('/admin/ledger', adminOnly, asyncHandler(adminController.getLedger));
router.get('/admin/ledger/export-csv', adminOnly, asyncHandler(adminController.exportLedgerCsv));

module.exports = router;
