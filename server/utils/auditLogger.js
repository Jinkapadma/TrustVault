const crypto = require('crypto');
const {
  AuditLog,
  AUDIT_ACTIONS,
  AUDIT_RESULTS,
  getSeverityForAction,
} = require('../models/AuditLog');
const { AuditCheckpoint } = require('../models/AuditCheckpoint');

const GENESIS_HASH = '0'.repeat(64);
const SENSITIVE_KEY_PATTERN =
  /(password|passhash|passwordhash|secret|token|cookie|session|storagekey|credential|accesskey|hmac)/i;

// In-process serialized append queue to prevent concurrent writes from racing
// on (sequence, previousHash).
let auditWriteQueue = Promise.resolve();

function getAuditHmacSecret() {
  if (process.env.AUDIT_HMAC_SECRET && process.env.AUDIT_HMAC_SECRET.trim().length >= 16) {
    return process.env.AUDIT_HMAC_SECRET.trim();
  }
  if (process.env.NODE_ENV !== 'production' && process.env.SESSION_SECRET) {
    return process.env.SESSION_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUDIT_HMAC_SECRET must be set to a long random secret in production.');
  }
  return 'trustvault-dev-fallback-audit-hmac-secret';
}

function sanitizeMetadata(input) {
  if (input === null || input === undefined) return {};
  if (Array.isArray(input)) {
    return input.map((item) => (typeof item === 'object' && item !== null ? sanitizeMetadata(item) : item));
  }
  if (typeof input !== 'object') return {};

  const safe = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (value === undefined) continue;
    if (typeof value === 'object' && value !== null && !(value instanceof Date)) {
      safe[key] = sanitizeMetadata(value);
    } else if (value instanceof Date) {
      safe[key] = value.toISOString();
    } else {
      safe[key] = value;
    }
  }
  return safe;
}

function canonicalize(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(value[k])}`).join(',')}}`;
}

function buildCanonicalPayload(entry, { legacy = false } = {}) {
  if (legacy) {
    return {
      sequence: entry.sequence,
      previousHash: entry.previousHash || null,
      action: entry.action,
      actor: {
        userId: entry.actor?.userId ? String(entry.actor.userId) : null,
        email: entry.actor?.email || null,
      },
      documentId: entry.documentId ? String(entry.documentId) : null,
      timestamp:
        entry.timestamp instanceof Date
          ? entry.timestamp.toISOString()
          : new Date(entry.timestamp).toISOString(),
      metadata: sanitizeMetadata(entry.metadata || {}),
    };
  }

  return {
    eventId: entry.eventId || null,
    sequence: entry.sequence,
    previousHash: entry.previousHash || null,
    action: entry.action,
    result: entry.result || AUDIT_RESULTS.SUCCESS,
    severity: entry.severity || getSeverityForAction(entry.action),
    actor: {
      userId: entry.actor?.userId ? String(entry.actor.userId) : null,
      email: entry.actor?.email || null,
      fullName: entry.actor?.fullName || null,
      role: entry.actor?.role || null,
    },
    documentId: entry.documentId ? String(entry.documentId) : null,
    recipient: {
      userId: entry.recipient?.userId ? String(entry.recipient.userId) : null,
      email: entry.recipient?.email || null,
    },
    timestamp:
      entry.timestamp instanceof Date
        ? entry.timestamp.toISOString()
        : new Date(entry.timestamp).toISOString(),
    metadata: sanitizeMetadata(entry.metadata || {}),
  };
}

function computeAuditEntryHash(entry, secret = getAuditHmacSecret(), options = {}) {
  const canonicalPayload = canonicalize(buildCanonicalPayload(entry, options));
  return crypto.createHmac('sha256', secret).update(canonicalPayload).digest('hex');
}

function computeCheckpointHmac(
  { checkpointKey, latestSequence, latestHash, totalChainedEntries },
  secret = getAuditHmacSecret()
) {
  const payload = canonicalize({
    checkpointKey,
    latestSequence,
    latestHash: latestHash || null,
    totalChainedEntries,
  });
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function extractRequestMetadata(req) {
  if (!req) return {};
  return {
    ip: req.ip || req.socket?.remoteAddress || null,
    userAgent: typeof req.get === 'function' ? req.get('user-agent') || null : null,
  };
}

async function writeChainedAuditEntry({
  eventId = null,
  actor = {},
  action,
  result = AUDIT_RESULTS.SUCCESS,
  documentId = null,
  recipient = null,
  metadata = {},
  req = null,
}) {
  const normalizedEventId =
    typeof eventId === 'string' && eventId.trim() ? eventId.trim() : crypto.randomUUID();

  // Reject duplicate logical event IDs before allocating a sequence number
  const duplicate = await AuditLog.findOne({ eventId: normalizedEventId }).select('_id').lean();
  if (duplicate) {
    const err = new Error(`Duplicate audit eventId rejected: ${normalizedEventId}`);
    err.code = 'DUPLICATE_AUDIT_EVENT';
    err.statusCode = 409;
    throw err;
  }

  const secret = getAuditHmacSecret();
  const safeActor = {
    userId: actor?.userId || actor?._id || actor?.id || null,
    email: actor?.email ? String(actor.email).trim().toLowerCase() : null,
    fullName: actor?.fullName ? String(actor.fullName).trim() : null,
    role: actor?.role ? String(actor.role).trim() : null,
  };

  const safeRecipient = {
    userId: recipient?.userId || recipient?._id || recipient?.id || null,
    email: recipient?.email
      ? String(recipient.email).trim().toLowerCase()
      : metadata?.recipientEmail
      ? String(metadata.recipientEmail).trim().toLowerCase()
      : null,
  };

  const mergedMetadata = sanitizeMetadata({
    ...extractRequestMetadata(req),
    ...metadata,
  });

  const lastChained = await AuditLog.findOne({
    sequence: { $ne: null },
    entryHash: { $ne: null },
  })
    .sort({ sequence: -1 })
    .lean();

  const sequence = lastChained ? lastChained.sequence + 1 : 1;
  const previousHash = lastChained ? lastChained.entryHash : GENESIS_HASH;
  const timestamp = new Date();
  const severity = getSeverityForAction(action);

  const entryBody = {
    eventId: normalizedEventId,
    sequence,
    actor: safeActor,
    action,
    result,
    severity,
    documentId: documentId || null,
    recipient: safeRecipient,
    timestamp,
    metadata: mergedMetadata,
    previousHash,
  };

  const entryHash = computeAuditEntryHash(entryBody, secret, { legacy: false });

  let created;
  try {
    created = await AuditLog.create({
      ...entryBody,
      entryHash,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      const dupErr = new Error(`Duplicate audit eventId rejected: ${normalizedEventId}`);
      dupErr.code = 'DUPLICATE_AUDIT_EVENT';
      dupErr.statusCode = 409;
      throw dupErr;
    }
    throw err;
  }

  // Update independent integrity checkpoint
  const totalChainedEntries = await AuditLog.countDocuments({
    sequence: { $ne: null },
    entryHash: { $ne: null },
  });
  const checkpointPayload = {
    checkpointKey: 'PRIMARY_AUDIT_CHAIN',
    latestSequence: sequence,
    latestHash: entryHash,
    totalChainedEntries,
  };
  const checkpointHmac = computeCheckpointHmac(checkpointPayload, secret);

  await AuditCheckpoint.findOneAndUpdate(
    { checkpointKey: 'PRIMARY_AUDIT_CHAIN' },
    { $set: { ...checkpointPayload, checkpointHmac } },
    { upsert: true, new: true }
  );

  return created;
}

async function recordAuditEvent(params) {
  const run = auditWriteQueue.then(() => writeChainedAuditEntry(params));
  // Keep queue healthy even if one write fails (e.g. duplicate eventId or DB error)
  auditWriteQueue = run.catch(() => undefined);
  return run;
}

/**
 * Best-effort wrapper for recording security denial events without crashing
 * the authorization denial HTTP response if audit persistence hits a transient issue.
 */
async function recordSecurityEventSafe(params) {
  try {
    return await recordAuditEvent({
      ...params,
      result: AUDIT_RESULTS.FAILURE,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[TrustVault Audit Warning] Failed to record security event:', err?.message);
    }
    return null;
  }
}

async function verifyAuditChain(options = {}) {
  const { verifierUser = null, persistCheckpointResult = false } = options;
  const secret = getAuditHmacSecret();

  const [allRecords, checkpoint] = await Promise.all([
    AuditLog.find({}).sort({ sequence: 1, timestamp: 1, _id: 1 }).lean(),
    AuditCheckpoint.findOne({ checkpointKey: 'PRIMARY_AUDIT_CHAIN' }).lean(),
  ]);

  const legacyRecords = allRecords.filter((r) => r.sequence == null || !r.entryHash);
  const chainedRecords = allRecords
    .filter((r) => r.sequence != null && r.entryHash)
    .sort((a, b) => a.sequence - b.sequence);

  const failures = [];
  const seenEventIds = new Set();
  let expectedPreviousHash = GENESIS_HASH;
  let expectedSequence = 1;
  let lastTimestampMs = null;

  for (const record of chainedRecords) {
    // 1. Check missing sequence gap(s)
    if (record.sequence > expectedSequence) {
      for (let missingSeq = expectedSequence; missingSeq < record.sequence; missingSeq += 1) {
        failures.push({
          sequence: missingSeq,
          id: null,
          reason: `Missing audit sequence #${missingSeq} (gap before #${record.sequence}).`,
        });
      }
      expectedSequence = record.sequence;
    } else if (record.sequence < expectedSequence) {
      failures.push({
        sequence: record.sequence,
        id: String(record._id),
        reason: `Duplicate or out-of-order sequence number #${record.sequence}.`,
      });
    }

    // 2. Check duplicate eventId
    if (record.eventId) {
      if (seenEventIds.has(record.eventId)) {
        failures.push({
          sequence: record.sequence,
          id: String(record._id),
          reason: `Duplicate eventId detected: ${record.eventId}.`,
        });
      }
      seenEventIds.add(record.eventId);
    }

    // 3. Check chronological ordering (allow small equal timestamps within same ms)
    const tsMs = new Date(record.timestamp).getTime();
    if (lastTimestampMs !== null && tsMs < lastTimestampMs - 1000) {
      failures.push({
        sequence: record.sequence,
        id: String(record._id),
        reason: 'Timestamp is earlier than preceding sequence entry.',
      });
    }
    lastTimestampMs = tsMs;

    // 4. Verify previousHash link (if prior sequence was missing, only break on hash mismatch after resync)
    if (record.previousHash !== expectedPreviousHash) {
      failures.push({
        sequence: record.sequence,
        id: String(record._id),
        reason: 'Broken previousHash link in audit chain.',
      });
    }

    // 5. Compute and verify HMAC entryHash (supporting legacy Phase 3 records without eventId)
    const isLegacyChained = !record.eventId;
    const recomputed = computeAuditEntryHash(record, secret, { legacy: isLegacyChained });
    if (record.entryHash !== recomputed) {
      failures.push({
        sequence: record.sequence,
        id: String(record._id),
        reason: 'Audit entry HMAC hash mismatch (possible record modification).',
      });
    }

    expectedPreviousHash = record.entryHash;
    expectedSequence = record.sequence + 1;
  }

  // 6. Verify against independent AuditCheckpoint (catches tail truncation or full wipe)
  if (checkpoint) {
    const expectedCheckpointHmac = computeCheckpointHmac(
      {
        checkpointKey: checkpoint.checkpointKey,
        latestSequence: checkpoint.latestSequence,
        latestHash: checkpoint.latestHash,
        totalChainedEntries: checkpoint.totalChainedEntries,
      },
      secret
    );

    if (checkpoint.checkpointHmac !== expectedCheckpointHmac) {
      failures.push({
        sequence: checkpoint.latestSequence,
        id: null,
        reason: 'Independent audit integrity checkpoint HMAC mismatch.',
      });
    }

    const lastObserved = chainedRecords[chainedRecords.length - 1] || null;
    if (checkpoint.latestSequence > 0 && !lastObserved) {
      failures.push({
        sequence: checkpoint.latestSequence,
        id: null,
        reason: `Audit log truncated: checkpoint expects sequence #${checkpoint.latestSequence}, found 0 entries.`,
      });
    } else if (lastObserved && lastObserved.sequence < checkpoint.latestSequence) {
      for (
        let missingTail = lastObserved.sequence + 1;
        missingTail <= checkpoint.latestSequence;
        missingTail += 1
      ) {
        failures.push({
          sequence: missingTail,
          id: null,
          reason: `Missing trailing audit record #${missingTail} detected via integrity checkpoint.`,
        });
      }
    } else if (
      lastObserved &&
      lastObserved.sequence === checkpoint.latestSequence &&
      lastObserved.entryHash !== checkpoint.latestHash
    ) {
      failures.push({
        sequence: checkpoint.latestSequence,
        id: String(lastObserved._id),
        reason: 'Latest audit entry hash does not match independent integrity checkpoint.',
      });
    }
  }

  const verifiedAt = new Date();
  const valid = failures.length === 0;

  if (persistCheckpointResult && checkpoint) {
    await AuditCheckpoint.updateOne(
      { checkpointKey: 'PRIMARY_AUDIT_CHAIN' },
      {
        $set: {
          lastVerifiedAt: verifiedAt,
          lastVerifiedValid: valid,
          lastVerifiedCount: chainedRecords.length,
          lastVerifiedBy: verifierUser
            ? {
                userId: verifierUser._id || verifierUser.id || null,
                email: verifierUser.email || null,
              }
            : { userId: null, email: null },
        },
      }
    );
  }

  return {
    valid,
    totalRecords: allRecords.length,
    verifiedCount: chainedRecords.length,
    legacyUnchainedRecords: legacyRecords.length,
    failures,
    missingCount: failures.filter((f) => f.reason.toLowerCase().includes('missing')).length,
    checkpointSequence: checkpoint ? checkpoint.latestSequence : null,
    verifiedAt: verifiedAt.toISOString(),
  };
}

async function verifyScopedAuditChain({ scopeQuery = {}, verifierUser = null } = {}) {
  const [fullReport, scopedRecords] = await Promise.all([
    verifyAuditChain({ verifierUser, persistCheckpointResult: false }),
    AuditLog.find(scopeQuery).select('_id sequence entryHash').lean(),
  ]);

  const scopedIdSet = new Set(scopedRecords.map((r) => String(r._id)));
  const scopedChainedCount = scopedRecords.filter(
    (r) => r.sequence != null && Boolean(r.entryHash)
  ).length;

  const safeFailures = (fullReport.failures || []).map((fail) => {
    if (fail.id && scopedIdSet.has(String(fail.id))) {
      return fail;
    }
    return {
      sequence: fail.sequence ?? null,
      id: null,
      reason: fail.reason?.toLowerCase().includes('missing')
        ? 'Missing audit record or chain gap detected.'
        : 'Audit chain integrity mismatch detected.',
    };
  });

  return {
    scope: 'SCOPED_USER',
    valid: fullReport.valid,
    totalRecords: scopedRecords.length,
    verifiedCount: scopedChainedCount,
    failures: safeFailures,
    missingCount: fullReport.missingCount,
    verifiedAt: fullReport.verifiedAt,
  };
}

module.exports = {
  AUDIT_ACTIONS,
  AUDIT_RESULTS,
  GENESIS_HASH,
  getAuditHmacSecret,
  sanitizeMetadata,
  canonicalize,
  computeAuditEntryHash,
  computeCheckpointHmac,
  extractRequestMetadata,
  writeChainedAuditEntry,
  recordAuditEvent,
  recordSecurityEventSafe,
  verifyAuditChain,
  verifyScopedAuditChain,
};
