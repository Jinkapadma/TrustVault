const crypto = require('crypto');
const path = require('path');

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const EXTENSION_TYPE_MAP = Object.freeze({
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
});

function detectFileSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return null;
  }

  // PDF: %PDF- (25 50 44 46 2D)
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { mimeType: 'application/pdf', ext: 'pdf' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF followed by valid JPEG marker
  if (
    buffer.length >= 4 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff &&
    [0xe0, 0xe1, 0xe2, 0xe3, 0xe8, 0xdb, 0xee, 0xfe].includes(buffer[3])
  ) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  return null;
}

function sanitizeFilename(rawName, fallbackExt = 'bin') {
  const nameStr = typeof rawName === 'string' ? rawName : '';
  const baseName = path.basename(nameStr.replace(/\\/g, '/'));

  const cleaned = baseName
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return `document.${fallbackExt}`;
  }

  if (cleaned.length <= 180) {
    return cleaned;
  }

  const ext = path.extname(cleaned);
  const stem = cleaned.slice(0, Math.max(1, 180 - ext.length));
  return `${stem}${ext}`;
}

function validateUploadedFile(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    return { valid: false, error: 'Please select a file to upload.' };
  }

  if (file.size === 0 || file.buffer.length === 0) {
    return { valid: false, error: 'Empty files cannot be uploaded.' };
  }

  if (file.buffer.length > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: 'File size exceeds the 10 MB maximum limit.' };
  }

  const detected = detectFileSignature(file.buffer);
  if (!detected) {
    return {
      valid: false,
      error: 'Unsupported or invalid file content. Only valid PDF, PNG, JPG, and JPEG files are allowed.',
    };
  }

  const rawExt = path.extname(typeof file.originalname === 'string' ? file.originalname : '').toLowerCase();
  const expectedMimeFromExt = EXTENSION_TYPE_MAP[rawExt];

  if (!expectedMimeFromExt) {
    return {
      valid: false,
      error: 'Unsupported file extension. Only .pdf, .png, .jpg, and .jpeg files are allowed.',
    };
  }

  if (expectedMimeFromExt !== detected.mimeType) {
    return {
      valid: false,
      error: 'File content does not match its extension. Upload rejected for security.',
    };
  }

  const safeName = sanitizeFilename(file.originalname, detected.ext);

  return {
    valid: true,
    mimeType: detected.mimeType,
    ext: detected.ext,
    originalName: safeName,
    fileSize: file.buffer.length,
    checksum: crypto.createHash('sha256').update(file.buffer).digest('hex'),
  };
}

function generateRandomStorageKey(ownerId, ext) {
  const safeOwner = String(ownerId).replace(/[^a-zA-Z0-9_-]/g, '');
  const safeExt = String(ext).replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  return `documents/${safeOwner}/${crypto.randomUUID()}.${safeExt}`;
}

function encodeContentDisposition(dispositionType, filename) {
  const safeAscii = sanitizeFilename(filename)
    .replace(/[^\x20-\x7E]/g, '_')
    .replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(sanitizeFilename(filename));
  return `${dispositionType}; filename="${safeAscii}"; filename*=UTF-8''${encoded}`;
}

module.exports = {
  MAX_FILE_SIZE_BYTES,
  detectFileSignature,
  sanitizeFilename,
  validateUploadedFile,
  generateRandomStorageKey,
  encodeContentDisposition,
};
