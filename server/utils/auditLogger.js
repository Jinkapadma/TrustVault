const { AuditLog, AUDIT_ACTIONS } = require('../models/AuditLog');

const SENSITIVE_KEY_PATTERN = /password|pass|secret|token|hash|authorization|cookie/i;

function sanitizeMetadata(value) {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeMetadata);
  }
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        continue;
      }
      clean[key] = sanitizeMetadata(val);
    }
    return clean;
  }
  return value;
}

function extractRequestMetadata(req) {
  const forwardedFor = req.headers['x-forwarded-for'];
  const ip = typeof forwardedFor === 'string'
    ? forwardedFor.split(',')[0].trim()
    : req.ip || req.socket?.remoteAddress || 'unknown';

  const userAgent = typeof req.headers['user-agent'] === 'string'
    ? req.headers['user-agent'].slice(0, 256)
    : 'unknown';

  return { ip, userAgent };
}

async function recordAuditEvent({ actor = {}, action, metadata = {} }) {
  const safeActor = {
    userId: actor.userId || null,
    email: typeof actor.email === 'string' ? actor.email.trim().toLowerCase() : null,
    role: typeof actor.role === 'string' ? actor.role : 'anonymous',
  };

  const safeMetadata = sanitizeMetadata(metadata) || {};

  return AuditLog.create({
    actor: safeActor,
    action,
    timestamp: new Date(),
    metadata: safeMetadata,
  });
}

module.exports = {
  AUDIT_ACTIONS,
  extractRequestMetadata,
  recordAuditEvent,
  sanitizeMetadata,
};

