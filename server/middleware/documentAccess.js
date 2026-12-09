const mongoose = require('mongoose');
const { Document } = require('../models/Document');
const {
  DocumentShare,
  SHARE_PERMISSIONS,
  SHARE_STATUSES,
} = require('../models/DocumentShare');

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
        query.select('+storageKey +storageProvider');
      }

      const doc = await query;
      if (!doc) {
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
        return res.status(404).json({ error: 'Document not found.' });
      }

      const activeShare = await DocumentShare.findOne({
        document: doc._id,
        sharedWith: req.user._id,
        status: SHARE_STATUSES.ACTIVE,
      });

      if (!activeShare) {
        return res.status(404).json({ error: 'Document not found.' });
      }

      if (requiredAction === ACCESS_ACTIONS.MANAGE_SHARE) {
        return res.status(403).json({
          error: 'Only the document owner or an authorized administrator can manage sharing.',
        });
      }

      if (
        requiredAction === ACCESS_ACTIONS.DOWNLOAD &&
        activeShare.permission !== SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD
      ) {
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
