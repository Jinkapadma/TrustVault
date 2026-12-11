const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const { Document, ALLOWED_MIME_TYPES } = require('../models/Document');
const {
  DocumentShare,
  SHARE_PERMISSIONS,
  SHARE_STATUSES,
} = require('../models/DocumentShare');
const { requireAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const { uploadLimiter } = require('../middleware/rateLimiters');
const { handleSingleFileUpload } = require('../middleware/upload');
const {
  ACCESS_ACTIONS,
  authorizeDocumentAccess,
} = require('../middleware/documentAccess');
const {
  registerActiveStream,
  abortActiveStreams,
} = require('../utils/activeStreamRegistry');
const {
  validateUploadedFile,
  generateRandomStorageKey,
  encodeContentDisposition,
} = require('../utils/fileValidation');
const {
  AUDIT_ACTIONS,
  extractRequestMetadata,
  recordAuditEvent,
} = require('../utils/auditLogger');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_PERMISSIONS = Object.values(SHARE_PERMISSIONS);

function destroyStreamSafely(stream) {
  if (stream && typeof stream.destroy === 'function') {
    stream.destroy();
  }
}

async function streamObjectToResponse(stream, res) {
  return new Promise((resolve, reject) => {
    stream.on('error', (err) => {
      destroyStreamSafely(stream);
      reject(err);
    });
    res.on('finish', resolve);
    res.on('close', () => {
      destroyStreamSafely(stream);
      resolve();
    });
    stream.pipe(res);
  });
}

function createDocumentsRouter(storageService) {
  const router = express.Router();

  // All document routes require an authenticated session
  router.use(requireAuth);

  // POST /api/documents/upload
  router.post(
    '/upload',
    uploadLimiter,
    verifyCsrf,
    handleSingleFileUpload('file'),
    async (req, res, next) => {
      let uploadedKey = null;
      let createdDocId = null;

      try {
        const validation = validateUploadedFile(req.file);
        if (!validation.valid) {
          return res.status(400).json({ error: validation.error });
        }

        const rawDescription = req.body?.description;
        if (rawDescription !== undefined && typeof rawDescription !== 'string') {
          return res.status(400).json({ error: 'Invalid document description.' });
        }
        const description =
          typeof rawDescription === 'string'
            ? rawDescription.trim().slice(0, 500)
            : '';

        const storageKey = generateRandomStorageKey(req.user._id, validation.ext);

        let putResult = null;
        try {
          putResult = await storageService.putObject({
            key: storageKey,
            body: req.file.buffer,
            contentType: validation.mimeType,
          });
          uploadedKey = storageKey;
        } catch (storageErr) {
          if (process.env.NODE_ENV !== 'test') {
            console.error('[TrustVault Storage Upload Error]', storageErr?.message);
          }
          return res.status(502).json({
            error: 'Failed to store document in private storage. Please try again.',
          });
        }

        const doc = await Document.create({
          owner: req.user._id,
          originalName: validation.originalName,
          storageKey,
          storageProvider: storageService.provider || 'gridfs',
          gridfsFileId: putResult?.fileId || null,
          mimeType: validation.mimeType,
          fileSize: validation.fileSize,
          checksum: validation.checksum,
          description,
        });
        createdDocId = doc._id;

        try {
          await recordAuditEvent({
            actor: {
              userId: req.user._id,
              email: req.user.email,
              fullName: req.user.fullName,
              role: req.user.role,
            },
            action: AUDIT_ACTIONS.DOCUMENT_UPLOAD,
            documentId: doc._id,
            metadata: {
              ...extractRequestMetadata(req),
              originalName: doc.originalName,
              mimeType: doc.mimeType,
              fileSize: doc.fileSize,
              checksum: doc.checksum,
              storageProvider: storageService.provider || 'local',
            },
          });
        } catch (auditErr) {
          await Document.deleteOne({ _id: createdDocId }).catch(() => null);
          await storageService.deleteObject(uploadedKey).catch(() => null);
          if (process.env.NODE_ENV !== 'test') {
            console.error('[CRITICAL AUDIT FAILURE - UPLOAD ROLLED BACK]', auditErr?.message);
          }
          return res.status(500).json({
            error: 'Upload aborted because security audit logging failed.',
          });
        }

        return res.status(201).json({
          document: doc.toSafeObject(),
        });
      } catch (err) {
        if (createdDocId) {
          await Document.deleteOne({ _id: createdDocId }).catch(() => null);
        }
        if (uploadedKey) {
          await storageService.deleteObject(uploadedKey).catch(() => null);
        }
        return next(err);
      }
    }
  );

  // GET /api/documents (Owner's uploaded documents)
  router.get('/', async (req, res, next) => {
    try {
      const parsedPage = Number.parseInt(req.query.page, 10);
      const parsedLimit = Number.parseInt(req.query.limit, 10);

      const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
      const limit =
        Number.isFinite(parsedLimit) && parsedLimit > 0
          ? Math.min(parsedLimit, 50)
          : 8;

      const sortMap = {
        newest: { createdAt: -1 },
        oldest: { createdAt: 1 },
        name: { originalName: 1, createdAt: -1 },
        size: { fileSize: -1, createdAt: -1 },
      };
      const sortKey = typeof req.query.sort === 'string' && sortMap[req.query.sort]
        ? req.query.sort
        : 'newest';

      const filter = { owner: req.user._id };
      const [documents, total, usageAgg] = await Promise.all([
        Document.find(filter)
          .sort(sortMap[sortKey])
          .skip((page - 1) * limit)
          .limit(limit),
        Document.countDocuments(filter),
        Document.aggregate([
          { $match: { owner: req.user._id } },
          { $group: { _id: null, usedBytes: { $sum: '$fileSize' } } },
        ]),
      ]);

      const usedBytes = usageAgg[0]?.usedBytes || 0;

      return res.status(200).json({
        documents: documents.map((doc) => doc.toSafeObject()),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        storage: {
          provider: storageService.provider || 'gridfs',
          isCloud: Boolean(storageService.isCloud),
          isPersistent: Boolean(
            storageService.isPersistent ?? storageService.isCloud
          ),
          usedBytes,
          quotaBytes: 100 * 1024 * 1024, // 100 MB workspace quota in Phase 2/3
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/documents/shared-with-me (Active documents shared with logged-in user)
  router.get('/shared-with-me', async (req, res, next) => {
    try {
      const parsedPage = Number.parseInt(req.query.page, 10);
      const parsedLimit = Number.parseInt(req.query.limit, 10);

      const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
      const limit =
        Number.isFinite(parsedLimit) && parsedLimit > 0
          ? Math.min(parsedLimit, 50)
          : 10;

      const filter = {
        sharedWith: req.user._id,
        status: SHARE_STATUSES.ACTIVE,
      };

      const [shares, total] = await Promise.all([
        DocumentShare.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .populate('document', 'originalName mimeType fileSize description createdAt')
          .populate('owner', 'fullName email'),
        DocumentShare.countDocuments(filter),
      ]);

      const validShares = shares
        .filter((s) => Boolean(s.document))
        .map((s) => s.toSafeObject());

      return res.status(200).json({
        shares: validShares,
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

  // GET /api/documents/my-shares (Sharing history & active shares managed by owner)
  router.get('/my-shares', async (req, res, next) => {
    try {
      const parsedPage = Number.parseInt(req.query.page, 10);
      const parsedLimit = Number.parseInt(req.query.limit, 10);

      const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
      const limit =
        Number.isFinite(parsedLimit) && parsedLimit > 0
          ? Math.min(parsedLimit, 50)
          : 20;

      const baseOwnerFilter = { owner: req.user._id };
      const filter = { ...baseOwnerFilter };
      if (
        typeof req.query.status === 'string' &&
        Object.values(SHARE_STATUSES).includes(req.query.status)
      ) {
        filter.status = req.query.status;
      }

      const [shares, total, totalAll, activeCount, revokedCount] = await Promise.all([
        DocumentShare.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .populate('document', 'originalName mimeType fileSize description createdAt')
          .populate('sharedWith', 'fullName email')
          .populate('revokedBy', 'fullName email'),
        DocumentShare.countDocuments(filter),
        DocumentShare.countDocuments(baseOwnerFilter),
        DocumentShare.countDocuments({ ...baseOwnerFilter, status: SHARE_STATUSES.ACTIVE }),
        DocumentShare.countDocuments({ ...baseOwnerFilter, status: SHARE_STATUSES.REVOKED }),
      ]);

      return res.status(200).json({
        shares: shares.map((s) => s.toSafeObject()),
        summary: {
          total: totalAll,
          active: activeCount,
          revoked: revokedCount,
        },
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

  // POST /api/documents/:id/share
  router.post(
    '/:id/share',
    verifyCsrf,
    authorizeDocumentAccess(ACCESS_ACTIONS.MANAGE_SHARE),
    async (req, res, next) => {
      try {
        const { document: doc, accessRole } = req.documentAccess;

        const rawEmail = req.body?.email;
        const rawPermission = req.body?.permission;

        if (typeof rawEmail !== 'string' || !rawEmail.trim()) {
          return res.status(400).json({ error: 'Recipient email address is required.' });
        }

        const email = rawEmail.trim().toLowerCase();
        if (email.length > 254 || !EMAIL_REGEX.test(email)) {
          return res.status(400).json({ error: 'Please enter a valid recipient email address.' });
        }

        if (typeof rawPermission !== 'string' || !VALID_PERMISSIONS.includes(rawPermission)) {
          return res.status(400).json({
            error: 'Invalid permission. Allowed values are VIEW_ONLY or VIEW_AND_DOWNLOAD.',
          });
        }

        const recipient = await User.findOne({ email });
        if (!recipient) {
          return res.status(404).json({
            error: 'No registered TrustVault user was found with that email address.',
          });
        }

        if (recipient._id.toString() === doc.owner.toString()) {
          return res.status(400).json({
            error: 'You cannot share a document with its own owner.',
          });
        }

        const existingActive = await DocumentShare.findOne({
          document: doc._id,
          sharedWith: recipient._id,
          status: SHARE_STATUSES.ACTIVE,
        });

        if (existingActive) {
          return res.status(409).json({
            error: 'This document is already actively shared with that user.',
          });
        }

        let share;
        try {
          share = await DocumentShare.create({
            document: doc._id,
            owner: doc.owner,
            sharedWith: recipient._id,
            permission: rawPermission,
            status: SHARE_STATUSES.ACTIVE,
          });
        } catch (createErr) {
          if (createErr && createErr.code === 11000) {
            return res.status(409).json({
              error: 'This document is already actively shared with that user.',
            });
          }
          throw createErr;
        }

        try {
          await recordAuditEvent({
            actor: {
              userId: req.user._id,
              email: req.user.email,
              fullName: req.user.fullName,
              role: req.user.role,
            },
            action: AUDIT_ACTIONS.DOCUMENT_SHARE,
            documentId: doc._id,
            recipient: {
              userId: recipient._id,
              email: recipient.email,
            },
            metadata: {
              ...extractRequestMetadata(req),
              accessRole,
              shareId: share._id.toString(),
              recipientId: recipient._id.toString(),
              recipientEmail: recipient.email,
              permission: share.permission,
              originalName: doc.originalName,
            },
          });
        } catch (auditErr) {
          await DocumentShare.deleteOne({ _id: share._id }).catch(() => null);
          if (process.env.NODE_ENV !== 'test') {
            console.error('[CRITICAL AUDIT FAILURE - SHARE ROLLED BACK]', auditErr?.message);
          }
          return res.status(500).json({
            error: 'Share aborted because security audit logging failed.',
          });
        }

        const populated = await DocumentShare.findById(share._id)
          .populate('document', 'originalName mimeType fileSize description createdAt')
          .populate('owner', 'fullName email')
          .populate('sharedWith', 'fullName email');

        return res.status(201).json({
          share: populated.toSafeObject(),
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  // PATCH /api/documents/:id/share/:shareId
  router.patch(
    '/:id/share/:shareId',
    verifyCsrf,
    authorizeDocumentAccess(ACCESS_ACTIONS.MANAGE_SHARE),
    async (req, res, next) => {
      try {
        const { document: doc, accessRole } = req.documentAccess;
        const { shareId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(shareId)) {
          return res.status(400).json({ error: 'Invalid share ID.' });
        }

        const rawPermission = req.body?.permission;
        if (typeof rawPermission !== 'string' || !VALID_PERMISSIONS.includes(rawPermission)) {
          return res.status(400).json({
            error: 'Invalid permission. Allowed values are VIEW_ONLY or VIEW_AND_DOWNLOAD.',
          });
        }

        const share = await DocumentShare.findOne({
          _id: shareId,
          document: doc._id,
        }).populate('sharedWith', 'fullName email');

        if (!share) {
          return res.status(404).json({ error: 'Share record not found for this document.' });
        }

        if (share.status === SHARE_STATUSES.REVOKED) {
          return res.status(400).json({
            error: 'Cannot modify permissions on a revoked share.',
          });
        }

        const previousPermission = share.permission;
        if (previousPermission === rawPermission) {
          const samePopulated = await DocumentShare.findById(share._id)
            .populate('document', 'originalName mimeType fileSize description createdAt')
            .populate('owner', 'fullName email')
            .populate('sharedWith', 'fullName email');
          return res.status(200).json({ share: samePopulated.toSafeObject() });
        }

        share.permission = rawPermission;
        await share.save();

        if (
          previousPermission === SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD &&
          rawPermission === SHARE_PERMISSIONS.VIEW_ONLY
        ) {
          abortActiveStreams(doc._id, share.sharedWith?._id || share.sharedWith, {
            accessType: 'DOWNLOAD',
          });
        }

        try {
          await recordAuditEvent({
            actor: {
              userId: req.user._id,
              email: req.user.email,
              fullName: req.user.fullName,
              role: req.user.role,
            },
            action: AUDIT_ACTIONS.DOCUMENT_PERMISSION_CHANGE,
            documentId: doc._id,
            recipient: {
              userId: share.sharedWith?._id || share.sharedWith || null,
              email: share.sharedWith?.email || null,
            },
            metadata: {
              ...extractRequestMetadata(req),
              accessRole,
              shareId: share._id.toString(),
              recipientId: (share.sharedWith?._id || share.sharedWith).toString(),
              recipientEmail: share.sharedWith?.email || null,
              previousPermission,
              newPermission: rawPermission,
              originalName: doc.originalName,
            },
          });
        } catch (auditErr) {
          share.permission = previousPermission;
          await share.save().catch(() => null);
          if (process.env.NODE_ENV !== 'test') {
            console.error(
              '[CRITICAL AUDIT FAILURE - PERMISSION CHANGE ROLLED BACK]',
              auditErr?.message
            );
          }
          return res.status(500).json({
            error: 'Permission update aborted because security audit logging failed.',
          });
        }

        const updatedPopulated = await DocumentShare.findById(share._id)
          .populate('document', 'originalName mimeType fileSize description createdAt')
          .populate('owner', 'fullName email')
          .populate('sharedWith', 'fullName email');

        return res.status(200).json({
          share: updatedPopulated.toSafeObject(),
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  // DELETE /api/documents/:id/share/:shareId (Revoke access while preserving history)
  router.delete(
    '/:id/share/:shareId',
    verifyCsrf,
    authorizeDocumentAccess(ACCESS_ACTIONS.MANAGE_SHARE),
    async (req, res, next) => {
      try {
        const { document: doc, accessRole } = req.documentAccess;
        const { shareId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(shareId)) {
          return res.status(400).json({ error: 'Invalid share ID.' });
        }

        const share = await DocumentShare.findOne({
          _id: shareId,
          document: doc._id,
        }).populate('sharedWith', 'fullName email');

        if (!share) {
          return res.status(404).json({ error: 'Share record not found for this document.' });
        }

        if (share.status === SHARE_STATUSES.REVOKED) {
          return res.status(400).json({ error: 'Access has already been revoked.' });
        }

        const revokedAt = new Date();
        share.status = SHARE_STATUSES.REVOKED;
        share.revokedAt = revokedAt;
        share.revokedBy = req.user._id;
        await share.save();

        const recipientId = share.sharedWith?._id || share.sharedWith;
        abortActiveStreams(doc._id, recipientId);

        try {
          await recordAuditEvent({
            actor: {
              userId: req.user._id,
              email: req.user.email,
              fullName: req.user.fullName,
              role: req.user.role,
            },
            action: AUDIT_ACTIONS.DOCUMENT_ACCESS_REVOKED,
            documentId: doc._id,
            recipient: {
              userId: recipientId,
              email: share.sharedWith?.email || null,
            },
            metadata: {
              ...extractRequestMetadata(req),
              accessRole,
              shareId: share._id.toString(),
              recipientId: recipientId.toString(),
              recipientEmail: share.sharedWith?.email || null,
              previousPermission: share.permission,
              originalName: doc.originalName,
            },
          });
        } catch (auditErr) {
          share.status = SHARE_STATUSES.ACTIVE;
          share.revokedAt = null;
          share.revokedBy = null;
          await share.save().catch(() => null);
          if (process.env.NODE_ENV !== 'test') {
            console.error('[CRITICAL AUDIT FAILURE - REVOCATION ROLLED BACK]', auditErr?.message);
          }
          return res.status(500).json({
            error: 'Access revocation aborted because security audit logging failed.',
          });
        }

        const populated = await DocumentShare.findById(share._id)
          .populate('document', 'originalName mimeType fileSize description createdAt')
          .populate('owner', 'fullName email')
          .populate('sharedWith', 'fullName email')
          .populate('revokedBy', 'fullName email');

        return res.status(200).json({
          message: 'Document access revoked immediately.',
          share: populated.toSafeObject(),
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  // GET /api/documents/:id/view
  router.get(
    '/:id/view',
    authorizeDocumentAccess(ACCESS_ACTIONS.VIEW, { includeStorageKey: true }),
    async (req, res, next) => {
      let stream = null;
      let unregisterStream = null;
      try {
        const { document: doc, accessRole, share } = req.documentAccess;

        if (!ALLOWED_MIME_TYPES.includes(doc.mimeType)) {
          return res.status(400).json({
            error: 'Preview is only supported for PDF and image documents.',
          });
        }

        let exists = false;
        try {
          exists = await storageService.headObject(doc.storageKey);
        } catch (storageErr) {
          if (process.env.NODE_ENV !== 'test') {
            console.error('[TrustVault Storage Head Error]', storageErr?.message);
          }
          return res.status(502).json({
            error: 'Unable to access private document storage.',
          });
        }

        if (!exists) {
          return res.status(404).json({ error: 'Stored document file not found.' });
        }

        try {
          stream = await storageService.getObjectStream(doc.storageKey);
        } catch (storageErr) {
          if (process.env.NODE_ENV !== 'test') {
            console.error('[TrustVault Storage Stream Error]', storageErr?.message);
          }
          return res.status(502).json({
            error: 'Unable to retrieve document from private storage.',
          });
        }

        try {
          await recordAuditEvent({
            actor: {
              userId: req.user._id,
              email: req.user.email,
              fullName: req.user.fullName,
              role: req.user.role,
            },
            action: AUDIT_ACTIONS.DOCUMENT_VIEW,
            documentId: doc._id,
            metadata: {
              ...extractRequestMetadata(req),
              accessRole,
              shareId: share ? share._id.toString() : null,
              originalName: doc.originalName,
              mimeType: doc.mimeType,
            },
          });
        } catch (auditErr) {
          destroyStreamSafely(stream);
          if (process.env.NODE_ENV !== 'test') {
            console.error('[CRITICAL AUDIT FAILURE - VIEW BLOCKED]', auditErr?.message);
          }
          return res.status(500).json({
            error: 'Document access denied because security audit logging failed.',
          });
        }

        res.setHeader('Content-Type', doc.mimeType);
        res.setHeader(
          'Content-Disposition',
          encodeContentDisposition('inline', doc.originalName)
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'none'; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'self'"
        );
        res.setHeader('Cache-Control', 'private, no-store');

        unregisterStream = registerActiveStream({
          documentId: doc._id,
          userId: req.user._id,
          stream,
          res,
          accessType: 'VIEW',
        });

        await streamObjectToResponse(stream, res);
        return undefined;
      } catch (err) {
        destroyStreamSafely(stream);
        if (!res.headersSent) {
          return next(err);
        }
        return undefined;
      } finally {
        if (unregisterStream) unregisterStream();
      }
    }
  );

  // GET /api/documents/:id/download
  router.get(
    '/:id/download',
    authorizeDocumentAccess(ACCESS_ACTIONS.DOWNLOAD, { includeStorageKey: true }),
    async (req, res, next) => {
      let stream = null;
      let unregisterStream = null;
      try {
        const { document: doc, accessRole, share } = req.documentAccess;

        let exists = false;
        try {
          exists = await storageService.headObject(doc.storageKey);
        } catch (storageErr) {
          if (process.env.NODE_ENV !== 'test') {
            console.error('[TrustVault Storage Head Error]', storageErr?.message);
          }
          return res.status(502).json({
            error: 'Unable to access private document storage.',
          });
        }

        if (!exists) {
          return res.status(404).json({ error: 'Stored document file not found.' });
        }

        try {
          stream = await storageService.getObjectStream(doc.storageKey);
        } catch (storageErr) {
          if (process.env.NODE_ENV !== 'test') {
            console.error('[TrustVault Storage Stream Error]', storageErr?.message);
          }
          return res.status(502).json({
            error: 'Unable to retrieve document from private storage.',
          });
        }

        try {
          await recordAuditEvent({
            actor: {
              userId: req.user._id,
              email: req.user.email,
              fullName: req.user.fullName,
              role: req.user.role,
            },
            action: AUDIT_ACTIONS.DOCUMENT_DOWNLOAD,
            documentId: doc._id,
            metadata: {
              ...extractRequestMetadata(req),
              accessRole,
              shareId: share ? share._id.toString() : null,
              originalName: doc.originalName,
              mimeType: doc.mimeType,
              fileSize: doc.fileSize,
            },
          });
        } catch (auditErr) {
          destroyStreamSafely(stream);
          if (process.env.NODE_ENV !== 'test') {
            console.error('[CRITICAL AUDIT FAILURE - DOWNLOAD BLOCKED]', auditErr?.message);
          }
          return res.status(500).json({
            error: 'Document download denied because security audit logging failed.',
          });
        }

        res.setHeader('Content-Type', doc.mimeType);
        res.setHeader(
          'Content-Disposition',
          encodeContentDisposition('attachment', doc.originalName)
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');

        unregisterStream = registerActiveStream({
          documentId: doc._id,
          userId: req.user._id,
          stream,
          res,
          accessType: 'DOWNLOAD',
        });

        await streamObjectToResponse(stream, res);
        return undefined;
      } catch (err) {
        destroyStreamSafely(stream);
        if (!res.headersSent) {
          return next(err);
        }
        return undefined;
      } finally {
        if (unregisterStream) unregisterStream();
      }
    }
  );

  // DELETE /api/documents/:id
  router.delete(
    '/:id',
    verifyCsrf,
    authorizeDocumentAccess(ACCESS_ACTIONS.DELETE, { includeStorageKey: true }),
    async (req, res, next) => {
      try {
        const { document: doc } = req.documentAccess;

        // Abort any active recipient streams before removing stored object
        const activeShares = await DocumentShare.find({
          document: doc._id,
          status: SHARE_STATUSES.ACTIVE,
        }).lean();
        for (const s of activeShares) {
          abortActiveStreams(doc._id, s.sharedWith);
        }

        let legacyMissingObject = false;
        try {
          await storageService.deleteObject(doc.storageKey);
        } catch (storageErr) {
          if (storageErr?.code === 'ENOENT' && doc.storageProvider === 'local') {
            legacyMissingObject = true;
          } else {
            if (process.env.NODE_ENV !== 'test') {
              console.error('[TrustVault Storage Delete Error]', storageErr?.message);
            }
            return res.status(502).json({
              error: 'Failed to delete document from private storage. Document was not removed.',
            });
          }
        }

        const deletedSnapshot = {
          _id: doc._id,
          owner: doc.owner,
          originalName: doc.originalName,
          storageKey: doc.storageKey,
          storageProvider: doc.storageProvider,
          mimeType: doc.mimeType,
          fileSize: doc.fileSize,
          checksum: doc.checksum,
          description: doc.description,
        };

        await Document.deleteOne({ _id: doc._id, owner: req.user._id });
        await DocumentShare.updateMany(
          { document: doc._id, status: SHARE_STATUSES.ACTIVE },
          {
            $set: {
              status: SHARE_STATUSES.REVOKED,
              revokedAt: new Date(),
              revokedBy: req.user._id,
            },
          }
        );

        try {
          await recordAuditEvent({
            actor: {
              userId: req.user._id,
              email: req.user.email,
              fullName: req.user.fullName,
              role: req.user.role,
            },
            action: AUDIT_ACTIONS.DOCUMENT_DELETE,
            documentId: doc._id,
            metadata: {
              ...extractRequestMetadata(req),
              originalName: doc.originalName,
              mimeType: doc.mimeType,
              fileSize: doc.fileSize,
              checksum: doc.checksum,
              storageProvider: doc.storageProvider || 'gridfs',
              ...(legacyMissingObject ? { legacyMissingObject: true } : {}),
            },
          });
        } catch (auditErr) {
          await Document.create(deletedSnapshot).catch(() => null);
          if (process.env.NODE_ENV !== 'test') {
            console.error('[CRITICAL AUDIT FAILURE - DELETE]', auditErr?.message);
          }
          return res.status(500).json({
            error: 'Document deletion could not be audited. Please contact an administrator.',
          });
        }

        return res.status(200).json({
          message: 'Document deleted successfully.',
          deletedId: doc._id.toString(),
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}

module.exports = { createDocumentsRouter };
