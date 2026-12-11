const mongoose = require('mongoose');

const ALLOWED_MIME_TYPES = Object.freeze([
  'application/pdf',
  'image/png',
  'image/jpeg',
]);

const documentSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    storageProvider: {
      type: String,
      enum: ['gridfs', 'r2', 'local'],
      default: 'gridfs',
      select: false,
    },
    gridfsFileId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      select: false,
    },
    mimeType: {
      type: String,
      required: true,
      enum: ALLOWED_MIME_TYPES,
    },
    fileSize: {
      type: Number,
      required: true,
      min: 1,
      max: 10 * 1024 * 1024,
    },
    checksum: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

documentSchema.index({ owner: 1, createdAt: -1 });

documentSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    originalName: this.originalName,
    mimeType: this.mimeType,
    fileSize: this.fileSize,
    checksum: this.checksum,
    description: this.description || '',
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Document = mongoose.model('Document', documentSchema);

module.exports = { Document, ALLOWED_MIME_TYPES };
