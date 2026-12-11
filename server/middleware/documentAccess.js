const mongoose = require('mongoose');
const { Document } = require('../models/Document');
const {
  DocumentShare,
  SHARE_PERMISSIONS,
  SHARE_STATUSES,
} = require('../models/DocumentShare');
const { AUDIT_ACTIONS } = require('../models/AuditLog');
const { recordSecurityEventSafe } = require('../utils/auditLogger');

const ACCESS_ACTIONS = Object.freeze({
  VIEW: 'VIEW',
  DOWNLOAD: 'DOWNLOAD',
  MANAGE_SHARE: 'MANAGE_SHARE',
  DELETE: 'DELETE',
});

function authorizeDocumentAccess(requiredAction, options = {}) {
  return async (req, res, next) => {
    try {
      const docId = req.params.id;
      if (!mongoose.Types.ObjectId.isValid(docId)) {
        return res.status(400).json({ error: 'Invalid document ID.' });
      }

      if (!req.user || !req.user._id) {
        return res.status(401).json({ error: 'Authentication required.' });
      }

      const query = Document.findById(docId);
      if (options.includeStorageKey) {
        query.select('+storageKey +storageProvider +gridfsFileId');
      }

      const doc = await query;
      if (!doc) {
        await recordSecurityEventSafe({
          actor: {
            userId: req.user._id,
            email: req.user.email,
            fullName: req.user.fullName,
            role: req.user.role,
          },
          action: AUDIT_ACTIONS.UNAUTHORIZED_ACCESS_ATTEMPT,
          documentId: docId,
          req,
          metadata: {
            attemptedAction: requiredAction,
            reason: 'document_not_found_or_guessed',
          },
        });
        return res.status(404).json({ error: 'Document not found.' });
      }

      const requesterId = req.user._id.toString();
      const isOwner = doc.owner.toString() === requesterId;

      if (isOwner) {
        req.documentAccess = {
          document: doc,
          accessRole: 'OWNER',
          share: null,
        };
        return next();
      }

      // Deliberate server-side administrator role policy (never from client payload)
      const isAdmin = req.user.role === 'admin';
      if (
        isAdmin &&
        [ACCESS_ACTIONS.VIEW, ACCESS_ACTIONS.DOWNLOAD, ACCESS_ACTIONS.MANAGE_SHARE].includes(
          requiredAction
        )
      ) {
        req.documentAccess = {
          document: doc,
          accessRole: 'ADMIN',
          share: null,
        };
        return next();
      }

      if (requiredAction === ACCESS_ACTIONS.DELETE) {
        await recordSecurityEventSafe({
          actor: {
            userId: req.user._id,
            email: req.user.email,
            fullName: req.user.fullName,
            role: req.user.role,
          },
          action: AUDIT_ACTIONS.PERMISSION_DENIED,
          documentId: doc._id,
          req,
          metadata: {
            attemptedAction: requiredAction,
            reason: 'non_owner_delete_attempt',
          },
        });
        return res.status(404).json({ error: 'Document not found.' });
      }

      const activeShare = await DocumentShare.findOne({
        document: doc._id,
        sharedWith: req.user._id,
        status: SHARE_STATUSES.ACTIVE,
      });

      if (!activeShare) {
        await recordSecurityEventSafe({
          actor: {
            userId: req.user._id,
            email: req.user.email,
            fullName: req.user.fullName,
            role: req.user.role,
          },
          action: AUDIT_ACTIONS.UNAUTHORIZED_ACCESS_ATTEMPT,
          documentId: doc._id,
          req,
          metadata: {
            attemptedAction: requiredAction,
            reason: 'no_active_share',
          },
        });
        return res.status(404).json({ error: 'Document not found.' });
      }

      if (requiredAction === ACCESS_ACTIONS.MANAGE_SHARE) {
        await recordSecurityEventSafe({
          actor: {
            userId: req.user._id,
            email: req.user.email,
            fullName: req.user.fullName,
            role: req.user.role,
          },
          action: AUDIT_ACTIONS.PERMISSION_DENIED,
          documentId: doc._id,
          req,
          metadata: {
            attemptedAction: requiredAction,
            reason: 'recipient_manage_share_attempt',
            originalName: doc.originalName,
          },
        });
        return res.status(403).json({
          error: 'Only the document owner or an authorized administrator can manage sharing.',
        });
      }

      if (
        requiredAction === ACCESS_ACTIONS.DOWNLOAD &&
        activeShare.permission !== SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD
      ) {
        await recordSecurityEventSafe({
          actor: {
            userId: req.user._id,
            email: req.user.email,
            fullName: req.user.fullName,
            role: req.user.role,
          },
          action: AUDIT_ACTIONS.UNAUTHORIZED_DOWNLOAD_ATTEMPT,
          documentId: doc._id,
          req,
          metadata: {
            attemptedAction: requiredAction,
            permission: activeShare.permission,
            reason: 'view_only_download_attempt',
            originalName: doc.originalName,
          },
        });
        return res.status(403).json({
          error: 'Your permission is View Only. Downloading this document is not permitted.',
        });
      }

      if (
        requiredAction === ACCESS_ACTIONS.VIEW &&
        ![SHARE_PERMISSIONS.VIEW_ONLY, SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD].includes(
          activeShare.permission
        )
      ) {
        return res.status(403).json({
          error: 'You do not have permission to view this document.',
        });
      }

      req.documentAccess = {
        document: doc,
        accessRole: 'RECIPIENT',
        share: activeShare,
      };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = {
  ACCESS_ACTIONS,
  authorizeDocumentAccess,
};
