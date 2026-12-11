const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const {
  AuditLog,
  AUDIT_ACTIONS,
  AUDIT_RESULTS,
  getSeverityForAction,
} = require('../models/AuditLog');
const { AuditCheckpoint } = require('../models/AuditCheckpoint');
const { Document } = require('../models/Document');
const {
  recordAuditEvent,
  recordSecurityEventSafe,
  verifyAuditChain,
  verifyScopedAuditChain,
} = require('../utils/auditLogger');

const router = express.Router();

const CATEGORY_ACTION_MAP = Object.freeze({
  login: [
    AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS,
    AUDIT_ACTIONS.AUTH_LOGIN_FAILURE,
    AUDIT_ACTIONS.AUTH_REGISTER_SUCCESS,
    AUDIT_ACTIONS.AUTH_LOGOUT,
  ],
  upload: [AUDIT_ACTIONS.DOCUMENT_UPLOAD, AUDIT_ACTIONS.DOCUMENT_DELETE],
  download: [AUDIT_ACTIONS.DOCUMENT_DOWNLOAD],
  share: [AUDIT_ACTIONS.DOCUMENT_SHARE, AUDIT_ACTIONS.DOCUMENT_PERMISSION_CHANGE],
  revocation: [AUDIT_ACTIONS.DOCUMENT_ACCESS_REVOKED, AUDIT_ACTIONS.DOCUMENT_REVOKE],
  documents: [
    AUDIT_ACTIONS.DOCUMENT_UPLOAD,
    AUDIT_ACTIONS.DOCUMENT_VIEW,
    AUDIT_ACTIONS.DOCUMENT_DOWNLOAD,
    AUDIT_ACTIONS.DOCUMENT_DELETE,
    AUDIT_ACTIONS.DOCUMENT_SHARE,
    AUDIT_ACTIONS.DOCUMENT_PERMISSION_CHANGE,
    AUDIT_ACTIONS.DOCUMENT_ACCESS_REVOKED,
  ],
  security: [
    AUDIT_ACTIONS.AUTH_LOGIN_FAILURE,
    AUDIT_ACTIONS.UNAUTHORIZED_ACCESS_ATTEMPT,
    AUDIT_ACTIONS.UNAUTHORIZED_DOWNLOAD_ATTEMPT,
    AUDIT_ACTIONS.PERMISSION_DENIED,
    AUDIT_ACTIONS.DOCUMENT_ACCESS_REVOKED,
  ],
});

const ACTION_LABELS = Object.freeze({
  AUTH_LOGIN_SUCCESS: 'User Signed In',
  AUTH_LOGIN_FAILURE: 'Failed Login Attempt',
  AUTH_REGISTER_SUCCESS: 'Account Created',
  AUTH_LOGOUT: 'User Signed Out',
  DOCUMENT_UPLOAD: 'Document Uploaded',
  DOCUMENT_VIEW: 'Document Viewed',
  DOCUMENT_DOWNLOAD: 'Document Downloaded',
  DOCUMENT_DELETE: 'Document Deleted',
  DOCUMENT_SHARE: 'Document Shared',
  DOCUMENT_PERMISSION_CHANGE: 'Permission Changed',
  DOCUMENT_ACCESS_REVOKED: 'Access Revoked',
  DOCUMENT_REVOKE: 'Access Revoked',
  UNAUTHORIZED_ACCESS_ATTEMPT: 'Unauthorized Access Blocked',
  UNAUTHORIZED_DOWNLOAD_ATTEMPT: 'Unauthorized Download Blocked',
  PERMISSION_DENIED: 'Permission Denied',
  AUDIT_EXPORT: 'Audit Report Exported',
  SECURITY_SCAN_RUN: 'Security Scan Executed',
});

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection (CSV Injection / DDE)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getSafeDocName(entry, viewer = null) {
  const isAdmin = viewer?.role === 'admin';
  const docObj =
    entry.documentId && typeof entry.documentId === 'object' ? entry.documentId : null;
  const isDocOwner =
    Boolean(docObj?.owner && viewer?._id && docObj.owner.toString() === viewer._id.toString());

  if (entry.metadata?.originalName) {
    return entry.metadata.originalName;
  }

  // Only reveal populated Document.originalName to admins or the document owner
  // (never leak another tenant's private filename on a denied probe event)
  if (docObj?.originalName && (isAdmin || isDocOwner || !viewer)) {
    return docObj.originalName;
  }

  return null;
}

function formatReadableEvent(entry, viewer = null) {
  const actorLabel = entry.actor?.email || 'System';
  const docName = getSafeDocName(entry, viewer);
  const recipientEmail = entry.recipient?.email || entry.metadata?.recipientEmail || null;
  const permission = entry.metadata?.newPermission || entry.metadata?.permission || null;

  switch (entry.action) {
    case AUDIT_ACTIONS.DOCUMENT_SHARE:
      return `${actorLabel} shared "${docName || 'document'}" with ${recipientEmail || 'recipient'}`;
    case AUDIT_ACTIONS.DOCUMENT_PERMISSION_CHANGE:
      return `Changed permissions for "${docName || 'document'}" to ${permission || 'updated role'}`;
    case AUDIT_ACTIONS.DOCUMENT_ACCESS_REVOKED:
    case AUDIT_ACTIONS.DOCUMENT_REVOKE:
      return `Revoked access for ${recipientEmail || 'recipient'} on "${docName || 'document'}"`;
    case AUDIT_ACTIONS.DOCUMENT_UPLOAD:
      return `${actorLabel} uploaded "${docName || 'document'}"`;
    case AUDIT_ACTIONS.DOCUMENT_VIEW:
      return `${actorLabel} viewed "${docName || 'document'}"`;
    case AUDIT_ACTIONS.DOCUMENT_DOWNLOAD:
      return `${actorLabel} downloaded "${docName || 'document'}"`;
    case AUDIT_ACTIONS.DOCUMENT_DELETE:
      return `${actorLabel} deleted "${docName || 'document'}"`;
    case AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS:
      return `${actorLabel} authenticated successfully`;
    case AUDIT_ACTIONS.AUTH_LOGIN_FAILURE:
      return `Failed login attempt for ${actorLabel}`;
    case AUDIT_ACTIONS.AUTH_REGISTER_SUCCESS:
      return `${actorLabel} registered a TrustVault account`;
    case AUDIT_ACTIONS.AUTH_LOGOUT:
      return `${actorLabel} ended session`;
    case AUDIT_ACTIONS.UNAUTHORIZED_DOWNLOAD_ATTEMPT:
      return `Blocked download attempt by ${actorLabel} on "${docName || 'document'}"`;
    case AUDIT_ACTIONS.UNAUTHORIZED_ACCESS_ATTEMPT:
      return `Blocked unauthorized access attempt by ${actorLabel}`;
    case AUDIT_ACTIONS.PERMISSION_DENIED:
      return `Denied privileged action for ${actorLabel}`;
    case AUDIT_ACTIONS.AUDIT_EXPORT:
      return `${actorLabel} exported ${entry.metadata?.exportedCount ?? 0} audit record(s)`;
    case AUDIT_ACTIONS.SECURITY_SCAN_RUN:
      return `${actorLabel} ran an isolated security scan (${entry.metadata?.passed ?? 0} passed, ${entry.metadata?.failed ?? 0} failed)`;
    default:
      return `${actorLabel} performed ${entry.action}`;
  }
}

function serializeAuditEntry(entry, { includeHashes = false, viewer = null } = {}) {
  const docName = getSafeDocName(entry, viewer);

  const docId =
    entry.documentId && typeof entry.documentId === 'object' && entry.documentId._id
      ? entry.documentId._id.toString()
      : entry.documentId
      ? entry.documentId.toString()
      : null;

  const base = {
    id: entry._id.toString(),
    eventId: entry.eventId || null,
    sequence: entry.sequence ?? null,
    action: entry.action,
    displayLabel: ACTION_LABELS[entry.action] || entry.action.replace(/_/g, ' '),
    description: formatReadableEvent(entry, viewer),
    result: entry.result || AUDIT_RESULTS.SUCCESS,
    severity: entry.severity || getSeverityForAction(entry.action),
    actor: {
      userId: entry.actor?.userId ? entry.actor.userId.toString() : null,
      email: entry.actor?.email || null,
      fullName: entry.actor?.fullName || null,
      role: entry.actor?.role || null,
    },
    actorEmail: entry.actor?.email || null,
    documentId: docId,
    documentName: docName,
    recipient: {
      userId: entry.recipient?.userId ? entry.recipient.userId.toString() : null,
      email: entry.recipient?.email || entry.metadata?.recipientEmail || null,
    },
    recipientEmail: entry.recipient?.email || entry.metadata?.recipientEmail || null,
    permission: entry.metadata?.newPermission || entry.metadata?.permission || null,
    hasIntegrityHash: Boolean(entry.entryHash),
    timestamp: entry.timestamp,
    metadata: entry.metadata || {},
  };

  if (includeHashes) {
    base.previousHash = entry.previousHash || null;
    base.entryHash = entry.entryHash || null;
  }

  return base;
}

async function getAuthorizedScope(user) {
  if (user.role === 'admin') {
    return { isAdmin: true, scopeQuery: {}, ownedDocIds: [] };
  }

  const ownedDocs = await Document.find({ owner: user._id }).select('_id').lean();
  const ownedDocIds = ownedDocs.map((d) => d._id);

  const orClauses = [
    { 'actor.userId': user._id },
  ];

  if (user.email) {
    orClauses.push({
      'actor.email': user.email.toLowerCase(),
      action: AUDIT_ACTIONS.AUTH_LOGIN_FAILURE,
    });
  }

  if (ownedDocIds.length > 0) {
    orClauses.push({ documentId: { $in: ownedDocIds } });
  }

  return {
    isAdmin: false,
    ownedDocIds,
    scopeQuery: { $or: orClauses },
  };
}

function resolveTimeWindow({ range, startDate, endDate }) {
  const now = new Date();
  if (range === 'all') {
    return { currentStart: null, currentEnd: null, previousStart: null, previousEnd: null };
  }

  if (range === 'custom' && startDate) {
    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : now;
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      const err = new Error('Invalid custom date range.');
      err.statusCode = 400;
      throw err;
    }
    const endOfDay = new Date(end);
    if (endDate && endDate.length <= 10) {
      endOfDay.setUTCHours(23, 59, 59, 999);
    }
    const durationMs = Math.max(endOfDay.getTime() - start.getTime(), 60 * 1000);
    return {
      currentStart: start,
      currentEnd: endOfDay,
      previousStart: new Date(start.getTime() - durationMs),
      previousEnd: start,
    };
  }

  let windowMs = 30 * 24 * 60 * 60 * 1000;
  if (range === '24h') windowMs = 24 * 60 * 60 * 1000;
  else if (range === '7d') windowMs = 7 * 24 * 60 * 60 * 1000;
  else if (range === '30d') windowMs = 30 * 24 * 60 * 60 * 1000;
  else if (!range) windowMs = 30 * 24 * 60 * 60 * 1000;

  const currentStart = new Date(now.getTime() - windowMs);
  const previousStart = new Date(currentStart.getTime() - windowMs);
  return {
    currentStart,
    currentEnd: now,
    previousStart,
    previousEnd: currentStart,
  };
}

async function buildFilterQuery(req, queryParams) {
  const { scopeQuery, isAdmin, ownedDocIds } = await getAuthorizedScope(req.user);
  const andClauses = [];

  if (Object.keys(scopeQuery).length > 0) {
    andClauses.push(scopeQuery);
  }

  const category = String(queryParams.category || 'all').toLowerCase();
  if (category !== 'all') {
    const actions = CATEGORY_ACTION_MAP[category];
    if (!actions) {
      const err = new Error('Invalid audit event category filter.');
      err.statusCode = 400;
      throw err;
    }
    andClauses.push({ action: { $in: actions } });
  }

  if (queryParams.action && typeof queryParams.action === 'string') {
    const requestedAction = queryParams.action.trim();
    if (!Object.values(AUDIT_ACTIONS).includes(requestedAction)) {
      const err = new Error('Invalid audit action filter.');
      err.statusCode = 400;
      throw err;
    }
    andClauses.push({ action: requestedAction });
  }

  if (queryParams.documentId) {
    const docId = String(queryParams.documentId).trim();
    if (!mongoose.Types.ObjectId.isValid(docId)) {
      const err = new Error('Invalid documentId filter.');
      err.statusCode = 400;
      throw err;
    }
    if (!isAdmin && !ownedDocIds.some((id) => id.toString() === docId)) {
      await recordSecurityEventSafe({
        actor: {
          userId: req.user._id,
          email: req.user.email,
          fullName: req.user.fullName,
          role: req.user.role,
        },
        action: AUDIT_ACTIONS.PERMISSION_DENIED,
        documentId: docId,
        req,
        metadata: {
          reason: 'unauthorized_document_audit_query',
        },
      });
      const err = new Error('You are not authorized to view audit logs for that document.');
      err.statusCode = 403;
      throw err;
    }
    andClauses.push({ documentId: new mongoose.Types.ObjectId(docId) });
  }

  if (queryParams.userId && queryParams.userId !== 'all') {
    const targetUserId = String(queryParams.userId).trim();
    if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
      const err = new Error('Invalid userId filter.');
      err.statusCode = 400;
      throw err;
    }
    if (!isAdmin && targetUserId !== req.user._id.toString()) {
      await recordSecurityEventSafe({
        actor: {
          userId: req.user._id,
          email: req.user.email,
          fullName: req.user.fullName,
          role: req.user.role,
        },
        action: AUDIT_ACTIONS.PERMISSION_DENIED,
        req,
        metadata: {
          reason: 'unauthorized_user_audit_filter',
          requestedUserId: targetUserId,
        },
      });
      const err = new Error('You are not authorized to view another user’s audit trail.');
      err.statusCode = 403;
      throw err;
    }
    andClauses.push({ 'actor.userId': new mongoose.Types.ObjectId(targetUserId) });
  }

  const search = typeof queryParams.search === 'string' ? queryParams.search.trim() : '';
  if (search) {
    const regex = new RegExp(escapeRegex(search.slice(0, 100)), 'i');
    andClauses.push({
      $or: [
        { 'metadata.originalName': regex },
        { 'actor.email': regex },
        { 'actor.fullName': regex },
        { 'recipient.email': regex },
        { 'metadata.recipientEmail': regex },
        { action: regex },
      ],
    });
  }

  const timeWindow = resolveTimeWindow({
    range: queryParams.range || '30d',
    startDate: queryParams.startDate,
    endDate: queryParams.endDate,
  });

  if (timeWindow.currentStart && timeWindow.currentEnd) {
    andClauses.push({
      timestamp: {
        $gte: timeWindow.currentStart,
        $lte: timeWindow.currentEnd,
      },
    });
  }

  const mongoQuery = andClauses.length > 0 ? { $and: andClauses } : {};
  return { mongoQuery, timeWindow, andClauses, isAdmin };
}

function computeTrendPercent(currentCount, previousCount) {
  if (!previousCount || previousCount <= 0) {
    return null;
  }
  return Math.round(((currentCount - previousCount) / previousCount) * 100);
}

// Attach requireAuth per-GET route so non-GET audit mutations return 404 directly
router.get('/summary', requireAuth, async (req, res, next) => {
  try {
    const { scopeQuery } = await getAuthorizedScope(req.user);
    const timeWindow = resolveTimeWindow({
      range: req.query.range || '30d',
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });

    const buildWindowMatch = (start, end) => {
      const clauses = [];
      if (Object.keys(scopeQuery).length > 0) clauses.push(scopeQuery);
      if (start && end) {
        clauses.push({ timestamp: { $gte: start, $lt: end } });
      }
      return clauses.length > 0 ? { $and: clauses } : {};
    };

    const currentMatch =
      timeWindow.currentStart && timeWindow.currentEnd
        ? buildWindowMatch(
            timeWindow.currentStart,
            new Date(timeWindow.currentEnd.getTime() + 1)
          )
        : buildWindowMatch(null, null);

    const shareActions = CATEGORY_ACTION_MAP.share;
    const downloadActions = CATEGORY_ACTION_MAP.download;
    const securityActions = CATEGORY_ACTION_MAP.security;

    const [
      totalEvents,
      shareEvents,
      downloadEvents,
      securityEvents,
      checkpoint,
      distinctActors,
    ] = await Promise.all([
      AuditLog.countDocuments(currentMatch),
      AuditLog.countDocuments({ ...currentMatch, action: { $in: shareActions } }),
      AuditLog.countDocuments({ ...currentMatch, action: { $in: downloadActions } }),
      AuditLog.countDocuments({ ...currentMatch, action: { $in: securityActions } }),
      AuditCheckpoint.findOne({ checkpointKey: 'PRIMARY_AUDIT_CHAIN' }).lean(),
      AuditLog.aggregate([
        { $match: Object.keys(scopeQuery).length > 0 ? scopeQuery : {} },
        { $match: { 'actor.userId': { $ne: null } } },
        {
          $group: {
            _id: '$actor.userId',
            email: { $first: '$actor.email' },
            fullName: { $first: '$actor.fullName' },
          },
        },
        { $sort: { email: 1 } },
        { $limit: 50 },
      ]),
    ]);

    let trends = {
      totalEvents: null,
      shareEvents: null,
      downloadEvents: null,
      securityEvents: null,
    };

    if (timeWindow.previousStart && timeWindow.previousEnd) {
      const prevMatch = buildWindowMatch(timeWindow.previousStart, timeWindow.previousEnd);
      const [prevTotal, prevShare, prevDownload, prevSecurity] = await Promise.all([
        AuditLog.countDocuments(prevMatch),
        AuditLog.countDocuments({ ...prevMatch, action: { $in: shareActions } }),
        AuditLog.countDocuments({ ...prevMatch, action: { $in: downloadActions } }),
        AuditLog.countDocuments({ ...prevMatch, action: { $in: securityActions } }),
      ]);

      trends = {
        totalEvents: computeTrendPercent(totalEvents, prevTotal),
        shareEvents: computeTrendPercent(shareEvents, prevShare),
        downloadEvents: computeTrendPercent(downloadEvents, prevDownload),
        securityEvents: computeTrendPercent(securityEvents, prevSecurity),
      };
    }

    return res.status(200).json({
      stats: {
        totalEvents,
        shareEvents,
        downloadEvents,
        securityEvents,
      },
      trends,
      actors: distinctActors.map((a) => ({
        userId: a._id.toString(),
        email: a.email,
        fullName: a.fullName || null,
      })),
      lastVerification:
        checkpoint && checkpoint.lastVerifiedAt
          ? {
              valid: checkpoint.lastVerifiedValid,
              verifiedCount: checkpoint.lastVerifiedCount || 0,
              verifiedAt: checkpoint.lastVerifiedAt,
            }
          : null,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/audit-logs/verify (Admin-only cryptographic integrity verification)
router.get('/verify', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const result = await verifyAuditChain({
      verifierUser: req.user,
      persistCheckpointResult: true,
    });
    return res.status(result.valid ? 200 : 409).json(result);
  } catch (err) {
    return next(err);
  }
});

// GET /api/audit-logs/verify-scoped (Authenticated owner/user cryptographic verification)
router.get('/verify-scoped', requireAuth, async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      const result = await verifyAuditChain({
        verifierUser: req.user,
        persistCheckpointResult: true,
      });
      return res.status(result.valid ? 200 : 409).json(result);
    }

    const { scopeQuery } = await getAuthorizedScope(req.user);
    const result = await verifyScopedAuditChain({
      scopeQuery,
      verifierUser: req.user,
    });
    return res.status(result.valid ? 200 : 409).json(result);
  } catch (err) {
    return next(err);
  }
});

// GET /api/audit-logs/export (CSV export with formula injection neutralization)
router.get('/export', requireAuth, async (req, res, next) => {
  try {
    const { mongoQuery } = await buildFilterQuery(req, req.query);
    const records = await AuditLog.find(mongoQuery)
      .sort({ timestamp: -1, sequence: -1 })
      .limit(5000)
      .populate('documentId', 'originalName owner')
      .lean();

    // Persist export audit event BEFORE streaming CSV (atomic audit requirement)
    await recordAuditEvent({
      actor: {
        userId: req.user._id,
        email: req.user.email,
        fullName: req.user.fullName,
        role: req.user.role,
      },
      action: AUDIT_ACTIONS.AUDIT_EXPORT,
      result: AUDIT_RESULTS.SUCCESS,
      req,
      metadata: {
        exportedCount: records.length,
        category: String(req.query.category || 'all'),
        range: String(req.query.range || '30d'),
      },
    });

    const header = [
      'Event ID',
      'Sequence',
      'Timestamp (ISO)',
      'Action',
      'Result',
      'Severity',
      'Actor Email',
      'Actor Role',
      'Document Name',
      'Recipient Email',
      'Details',
    ]
      .map(escapeCsvCell)
      .join(',');

    const lines = records.map((entry) => {
      const serialized = serializeAuditEntry(entry, { viewer: req.user });
      return [
        serialized.eventId || '',
        serialized.sequence ?? '',
        serialized.timestamp ? new Date(serialized.timestamp).toISOString() : '',
        serialized.action,
        serialized.result,
        serialized.severity,
        serialized.actorEmail || '',
        serialized.actor?.role || '',
        serialized.documentName || '',
        serialized.recipientEmail || '',
        serialized.description || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csvContent = `${header}\r\n${lines.join('\r\n')}\r\n`;
    const dateStamp = new Date().toISOString().slice(0, 10);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="trustvault-audit-log-${dateStamp}.csv"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(csvContent);
  } catch (err) {
    return next(err);
  }
});

// GET /api/audit-logs (Paginated, filtered audit timeline)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const { mongoQuery, isAdmin } = await buildFilterQuery(req, req.query);

    const [logs, total] = await Promise.all([
      AuditLog.find(mongoQuery)
        .sort({ timestamp: -1, sequence: -1 })
        .skip(skip)
        .limit(limit)
        .populate('documentId', 'originalName owner')
        .lean(),
      AuditLog.countDocuments(mongoQuery),
    ]);

    return res.status(200).json({
      logs: logs.map((entry) =>
        serializeAuditEntry(entry, { includeHashes: false, viewer: req.user })
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      viewerScope: isAdmin ? 'GLOBAL_ADMIN' : 'SCOPED_USER',
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/audit-logs/:id (Single audit event details with strict ownership/admin check)
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid audit log ID.' });
    }

    const entry = await AuditLog.findById(id)
      .populate('documentId', 'originalName owner')
      .lean();

    if (!entry) {
      return res.status(404).json({ error: 'Audit log record not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    if (!isAdmin) {
      const isActor =
        entry.actor?.userId && entry.actor.userId.toString() === req.user._id.toString();
      const isLoginFailureForSelf =
        entry.action === AUDIT_ACTIONS.AUTH_LOGIN_FAILURE &&
        entry.actor?.email &&
        req.user.email &&
        entry.actor.email.toLowerCase() === req.user.email.toLowerCase();
      const isDocOwner =
        entry.documentId &&
        entry.documentId.owner &&
        entry.documentId.owner.toString() === req.user._id.toString();

      if (!isActor && !isLoginFailureForSelf && !isDocOwner) {
        await recordSecurityEventSafe({
          actor: {
            userId: req.user._id,
            email: req.user.email,
            fullName: req.user.fullName,
            role: req.user.role,
          },
          action: AUDIT_ACTIONS.UNAUTHORIZED_ACCESS_ATTEMPT,
          documentId: entry.documentId?._id || null,
          req,
          metadata: {
            reason: 'unauthorized_audit_detail_access',
            targetAuditId: id,
          },
        });
        return res.status(403).json({
          error: 'You are not authorized to inspect this audit record.',
        });
      }
    }

    return res.status(200).json({
      event: serializeAuditEntry(entry, { includeHashes: true, viewer: req.user }),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
