const imagekit = require('../services/imagekit.service');
const { logAudit } = require('../services/audit.service');

function httpError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

async function uploadImage(req, res) {
  const dataUrl = req.body?.file || req.body?.data_url || req.body?.image;
  if (!dataUrl) throw httpError('No image data received.');

  const folder =
    req.user.role === 'PROMOTER'
      ? '/nexuslink/promoter-proofs'
      : req.user.role === 'BRAND'
        ? '/nexuslink/brand-assets'
        : '/nexuslink/misc';

  const result = await imagekit.uploadImage(dataUrl, {
    fileName: req.body?.fileName || `${req.user.role.toLowerCase()}-${Date.now()}`,
    folder
  });

  await logAudit({
    actor: req.user,
    action: 'IMAGE_UPLOADED',
    entityType: 'Image',
    entityId: result.fileId,
    metadata: { folder, size: result.size },
    req
  });

  res.json({ image: result, configured: true });
}

async function uploadStatus(_req, res) {
  res.json({ configured: imagekit.isConfigured(), localFallback: !imagekit.isConfigured() });
}

module.exports = { uploadImage, uploadStatus };
