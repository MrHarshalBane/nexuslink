const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireAuth } = require('../middleware/auth');
const uploadController = require('../controllers/upload.controller');

const router = express.Router();

router.post('/uploads/image', requireAuth, asyncHandler(uploadController.uploadImage));

module.exports = router;
