const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireAuth } = require('../middleware/auth');
const authController = require('../controllers/auth.controller');

const router = express.Router();

router.post('/auth/login', asyncHandler(authController.login));
router.post('/auth/register', asyncHandler(authController.register));
router.get('/auth/me', requireAuth, asyncHandler(authController.me));
router.patch('/auth/profile', requireAuth, asyncHandler(authController.updateProfile));

module.exports = router;
