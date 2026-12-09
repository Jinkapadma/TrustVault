const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { AuditLog } = require('../models/AuditLog');
const { Document } = require('../models/Document');
const { verifyAuditChain } = require('../utils/auditLogger');

const router = express.Router();

// Read-only audit activity for the authenticated user (actor or document owner)
router.get('/my-activity', requireAuth, async (req, res, next) => {
  try {
    const parsedPage = Number.parseInt(req.query.page, 10);
    const parsedLimit = Number.parseInt(req.query.limit, 10);

    const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(parsedLimit, 50)
        : 15;

    const ownedDocs = await Document.find({ owner: req.user._id }).select('_id').lean();
    const ownedDocIds = ownedDocs.map((d) => d._id);

    const filter = {
      $or: [
        { 'actor.userId': req.user._id },
        ...(ownedDocIds.length > 0 ? [{ documentId: { $in: ownedDocIds } }] : []),
      ],
    };

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ timestamp: -1, sequence: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    const safeLogs = logs.map((entry) => ({
      id: entry._id.toString(),
      sequence: entry.sequence || null,
      action: entry.action,
      actorEmail: entry.actor?.email || null,
      documentId: entry.documentId ? entry.documentId.toString() : null,
      documentName: entry.metadata?.originalName || null,
      recipientEmail: entry.metadata?.recipientEmail || null,
      permission: entry.metadata?.permission || entry.metadata?.newPermission || null,
      timestamp: entry.timestamp,
      hasIntegrityHash: Boolean(entry.entryHash),
    }));

    return res.status(200).json({
      logs: safeLogs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
});

// Administrator-only audit chain integrity verification (read-only)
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

module.exports = router;
