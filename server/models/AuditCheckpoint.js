const mongoose = require('mongoose');

/**
 * Independent integrity checkpoint tracking the highest committed sequence
 * and entry hash, protecting against tail-truncation tampering.
 */
const auditCheckpointSchema = new mongoose.Schema(
  {
    checkpointKey: {
      type: String,
      required: true,
      unique: true,
      default: 'PRIMARY_AUDIT_CHAIN',
    },
    latestSequence: {
      type: Number,
      required: true,
      default: 0,
    },
    latestHash: {
      type: String,
      default: null,
    },
    totalChainedEntries: {
      type: Number,
      required: true,
      default: 0,
    },
    checkpointHmac: {
      type: String,
      required: true,
    },
    lastVerifiedAt: {
      type: Date,
      default: null,
    },
    lastVerifiedValid: {
      type: Boolean,
      default: null,
    },
    lastVerifiedCount: {
      type: Number,
      default: 0,
    },
    lastVerifiedBy: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      email: {
        type: String,
        default: null,
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const AuditCheckpoint = mongoose.model('AuditCheckpoint', auditCheckpointSchema);

module.exports = { AuditCheckpoint };
