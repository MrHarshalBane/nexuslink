const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');

const UPLOAD_URL = 'https://upload.imagekit.io/api/v1/files/upload';
const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '../../uploads');

function isConfigured() {
  return Boolean(env.imagekit.publicKey && env.imagekit.privateKey && env.imagekit.urlEndpoint);
}

function localFallbackEnabled() {
  return !env.isProd && String(process.env.ALLOW_LOCAL_UPLOADS || 'true') !== 'false';
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw Object.assign(new Error('Invalid image payload. Expected a data URL.'), { status: 400 });
  }
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) throw Object.assign(new Error('Invalid image payload.'), { status: 400 });

  const mime = match[1] || 'image/png';
  const isBase64 = Boolean(match[2]);
  const raw = match[3] || '';
  const buffer = isBase64 ? Buffer.from(raw, 'base64') : Buffer.from(decodeURIComponent(raw), 'utf8');

  if (buffer.length === 0) throw Object.assign(new Error('Image payload is empty.'), { status: 400 });
  if (buffer.length > 8 * 1024 * 1024) {
    throw Object.assign(new Error('Image is too large. Maximum size is 8 MB.'), { status: 400 });
  }

  return { mime, buffer };
}

function extensionFor(mime) {
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('gif')) return 'gif';
  return 'png';
}

async function uploadLocal(dataUrl, { fileName = 'proof' } = {}) {
  const { mime, buffer } = parseDataUrl(dataUrl);
  const ext = extensionFor(mime);
  const safeBase = String(fileName || 'proof')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .slice(0, 60);
  const name = `${safeBase || 'proof'}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(LOCAL_UPLOAD_DIR, name), buffer);

  return {
    url: `/uploads/${name}`,
    fileId: `local:${name}`,
    name,
    thumbnailUrl: `/uploads/${name}`,
    size: buffer.length,
    local: true
  };
}

async function uploadImage(dataUrl, { fileName = 'proof', folder = '/nexuslink/proofs' } = {}) {
  if (!isConfigured()) {
    if (localFallbackEnabled()) {
      return uploadLocal(dataUrl, { fileName });
    }
    throw Object.assign(
      new Error('Image storage is not configured. Set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT.'),
      { status: 503, code: 'IMAGEKIT_NOT_CONFIGURED' }
    );
  }

  const { mime, buffer } = parseDataUrl(dataUrl);
  const safeName = String(fileName || 'proof')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .slice(0, 80);
  const finalName = safeName.includes('.') ? safeName : `${safeName}.${extensionFor(mime)}`;

  const auth = Buffer.from(`${env.imagekit.privateKey}:`).toString('base64');
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mime }), finalName);
  form.append('fileName', finalName);
  form.append('folder', folder);
  form.append('useUniqueFileName', 'true');

  const response = await fetch(UPLOAD_URL, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}` },
    body: form
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.message || `ImageKit upload failed (${response.status})`;
    throw Object.assign(new Error(message), { status: 502 });
  }

  return {
    url: payload.url,
    fileId: payload.fileId,
    name: payload.name,
    thumbnailUrl: payload.thumbnailUrl || payload.url,
    size: payload.size
  };
}

async function uploadMany(dataUrls, options) {
  const results = [];
  for (let i = 0; i < dataUrls.length; i += 1) {
    const result = await uploadImage(dataUrls[i], {
      ...options,
      fileName: `${options?.fileName || 'proof'}-${i + 1}`
    });
    results.push(result);
  }
  return results;
}

module.exports = { isConfigured, uploadImage, uploadMany, parseDataUrl };
