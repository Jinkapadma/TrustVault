const mongoose = require('mongoose');

const SHARE_PERMISSIONS = Object.freeze({
  VIEW_ONLY: 'VIEW_ONLY',
  VIEW_AND_DOWNLOAD: 'VIEW_AND_DOWNLOAD',
});

const SHARE_STATUSES = Object.freeze({
  ACTIVE: 'ACTIVE',
  REVOKED: 'REVOKED',
});

const documentShareSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sharedWith: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    permission: {
      type: String,
      required: true,
      enum: Object.values(SHARE_PERMISSIONS),
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(SHARE_STATUSES),
      default: SHARE_STATUSES.ACTIVE,
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Prevent duplicate active shares for the same document and recipient while preserving revoked history
documentShareSchema.index(
  { document: 1, sharedWith: 1 },
  {
    unique: true,
    partialFilterExpression: { status: SHARE_STATUSES.ACTIVE },
  }
);

documentShareSchema.index({ sharedWith: 1, status: 1, createdAt: -1 });
documentShareSchema.index({ owner: 1, createdAt: -1 });

documentShareSchema.methods.toSafeObject = function toSafeObject() {
  const formatUserRef = (ref) => {
    if (!ref) return null;
    if (typeof ref === 'object' && ref._id) {
      return {
        id: ref._id.toString(),
        fullName: ref.fullName || '',
        email: ref.email || '',
      };
    }
    return { id: ref.toString() };
  };

  const formatDocRef = (ref) => {
    if (!ref) return null;
    if (typeof ref === 'object' && ref._id) {
      return {
        id: ref._id.toString(),
        originalName: ref.originalName,
        mimeType: ref.mimeType,
        fileSize: ref.fileSize,
        description: ref.description || '',
        createdAt: ref.createdAt,
      };
    }
    return { id: ref.toString() };
  };

  return {
    id: this._id.toString(),
    document: formatDocRef(this.document),
    owner: formatUserRef(this.owner),
    sharedWith: formatUserRef(this.sharedWith),
    permission: this.permission,
    status: this.status,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    revokedAt: this.revokedAt,
    revokedBy: formatUserRef(this.revokedBy),
  };
};

const DocumentShare = mongoose.model('DocumentShare', documentShareSchema);

module.exports = {
  DocumentShare,
  SHARE_PERMISSIONS,
  SHARE_STATUSES,
};
