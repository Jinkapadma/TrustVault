const crypto = require('crypto');
const { AuditLog, AUDIT_ACTIONS } = require('../models/AuditLog');

const GENESIS_HASH = '0'.repeat(64);
const SENSITIVE_KEY_PATTERN =
  /password|pass|secret|token|hash|authorization|cookie|storagekey|accesskey|accountid|endpoint|content|buffer/i;

let auditWriteQueue = Promise.resolve();
let warnedFallbackSecret = false;

function getAuditHmacSecret() {
  const configured = process.env.AUDIT_HMAC_SECRET;
  if (
    configured &&
    configured.trim() &&
    configured.trim() !== 'replace_with_a_long_random_hmac_secret'
  ) {
    return configured.trim();
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUDIT_HMAC_SECRET environment variable is required in production.');
  }

  const sessionSecret = process.env.SESSION_SECRET;
  if (sessionSecret && sessionSecret.trim()) {
    if (!warnedFallbackSecret && process.env.NODE_ENV !== 'test') {
      warnedFallbackSecret = true;
      console.warn(
        '[TrustVault Security Notice] AUDIT_HMAC_SECRET is not set in server/.env; deriving local dev HMAC key from SESSION_SECRET.'
      );
    }
    return crypto
      .createHmac('sha256', sessionSecret.trim())
      .update('trustvault-audit-chain-dev-key')
      .digest('hex');
  }

  throw new Error('AUDIT_HMAC_SECRET is not configured.');
}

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
    if (typeof value.toHexString === 'function') {
      return value.toHexString();
    }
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

function canonicalize(value) {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }
  if (typeof value === 'object' && typeof value.toHexString === 'function') {
    return JSON.stringify(value.toHexString());
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(',')}]`;
  }
  if (typeof value === 'object') {
    const sortedKeys = Object.keys(value).sort();
    const pairs = sortedKeys.map(
      (key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`
    );
    return `{${pairs.join(',')}}`;
  }
  return JSON.stringify(value);
}

function computeAuditEntryHash(recordFields, secret = getAuditHmacSecret()) {
  const canonicalPayload = canonicalize({
    sequence: recordFields.sequence,
    previousHash: recordFields.previousHash,
    actor: {
      userId: recordFields.actor?.userId ? String(recordFields.actor.userId) : null,
      email: recordFields.actor?.email || null,
      role: recordFields.actor?.role || 'anonymous',
    },
    action: recordFields.action,
    documentId: recordFields.documentId ? String(recordFields.documentId) : null,
    timestamp:
      recordFields.timestamp instanceof Date
        ? recordFields.timestamp.toISOString()
        : new Date(recordFields.timestamp).toISOString(),
    metadata: recordFields.metadata || {},
  });

  return crypto
    .createHmac('sha256', secret)
    .update(canonicalPayload)
    .digest('hex');
}

function extractRequestMetadata(req) {
  const forwardedFor = req.headers['x-forwarded-for'];
  const ip =
    typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0].trim()
      : req.ip || req.socket?.remoteAddress || 'unknown';

  const userAgent =
    typeof req.headers['user-agent'] === 'string'
      ? req.headers['user-agent'].slice(0, 256)
      : 'unknown';

  return { ip, userAgent };
}

async function writeChainedAuditEntry({ actor, action, documentId, metadata }) {
  const secret = getAuditHmacSecret();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const lastEntry = await AuditLog.findOne({
      sequence: { $exists: true, $ne: null },
      entryHash: { $exists: true, $ne: null },
    })
      .sort({ sequence: -1 })
      .lean();

    const sequence = lastEntry ? lastEntry.sequence + 1 : 1;
    const previousHash = lastEntry ? lastEntry.entryHash : GENESIS_HASH;
    const timestamp = new Date();

    const entryFields = {
      sequence,
      actor,
      action,
      documentId: documentId || null,
      timestamp,
      metadata,
      previousHash,
    };

    const entryHash = computeAuditEntryHash(entryFields, secret);

    try {
      return await AuditLog.create({
        ...entryFields,
        entryHash,
      });
    } catch (err) {
      if (err && err.code === 11000 && attempt < 2) {
        continue;
      }
      throw err;
    }
  }

  throw new Error('Failed to append audit record due to sequence contention.');
}

async function recordAuditEvent({
  actor = {},
  action,
  documentId = null,
  metadata = {},
}) {
  const safeActor = {
    userId: actor.userId || null,
    email: typeof actor.email === 'string' ? actor.email.trim().toLowerCase() : null,
    role: typeof actor.role === 'string' ? actor.role : 'anonymous',
  };

  const safeMetadata = sanitizeMetadata(metadata) || {};

  const runTask = () =>
    writeChainedAuditEntry({
      actor: safeActor,
      action,
      documentId,
      metadata: safeMetadata,
    });

  // Serialize writes in-process so sequence & previousHash stay strictly ordered
  const resultPromise = auditWriteQueue.then(runTask, runTask);
  auditWriteQueue = resultPromise.catch(() => {});
  return resultPromise;
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function verifyAuditChain(secretOverride) {
  const secret = secretOverride || getAuditHmacSecret();
  const records = await AuditLog.find({}).sort({ sequence: 1, timestamp: 1 }).lean();

  const legacyRecords = [];
  const chainedRecords = [];

  for (const record of records) {
    if (typeof record.sequence === 'number' && typeof record.entryHash === 'string') {
      chainedRecords.push(record);
    } else {
      legacyRecords.push(record._id.toString());
    }
  }

  const failures = [];
  let expectedPreviousHash = GENESIS_HASH;
  let expectedSequence = 1;
  let verifiedCount = 0;

  for (const entry of chainedRecords) {
    const entryId = entry._id.toString();

    if (entry.sequence !== expectedSequence) {
      failures.push({
        id: entryId,
        sequence: entry.sequence,
        reason: `Sequence gap or mismatch: expected ${expectedSequence}, found ${entry.sequence}`,
      });
    }

    if (!timingSafeHexEqual(entry.previousHash, expectedPreviousHash)) {
      failures.push({
        id: entryId,
        sequence: entry.sequence,
        reason: 'previousHash mismatch against preceding audit entry',
      });
    }

    const recomputedHash = computeAuditEntryHash(entry, secret);
    if (!timingSafeHexEqual(entry.entryHash, recomputedHash)) {
      failures.push({
        id: entryId,
        sequence: entry.sequence,
        reason: 'entryHash HMAC mismatch (record contents may have been modified)',
      });
    } else if (
      entry.sequence === expectedSequence &&
      timingSafeHexEqual(entry.previousHash, expectedPreviousHash)
    ) {
      verifiedCount += 1;
    }

    expectedPreviousHash = entry.entryHash;
    expectedSequence = entry.sequence + 1;
  }

  return {
    valid: failures.length === 0,
    totalRecords: records.length,
    chainedRecords: chainedRecords.length,
    legacyUnchainedRecords: legacyRecords.length,
    verifiedCount,
    failures,
  };
}

module.exports = {
  AUDIT_ACTIONS,
  GENESIS_HASH,
  extractRequestMetadata,
  recordAuditEvent,
  sanitizeMetadata,
  computeAuditEntryHash,
  verifyAuditChain,
};
