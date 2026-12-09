const mongoose = require('mongoose');

const AUDIT_ACTIONS = Object.freeze({
  AUTH_LOGIN_SUCCESS: 'AUTH_LOGIN_SUCCESS',
  AUTH_LOGIN_FAILURE: 'AUTH_LOGIN_FAILURE',
  AUTH_REGISTER_SUCCESS: 'AUTH_REGISTER_SUCCESS',
  AUTH_LOGOUT: 'AUTH_LOGOUT',
  DOCUMENT_UPLOAD: 'DOCUMENT_UPLOAD',
  DOCUMENT_VIEW: 'DOCUMENT_VIEW',
  DOCUMENT_DOWNLOAD: 'DOCUMENT_DOWNLOAD',
  DOCUMENT_DELETE: 'DOCUMENT_DELETE',
  DOCUMENT_SHARE: 'DOCUMENT_SHARE',
  DOCUMENT_PERMISSION_CHANGE: 'DOCUMENT_PERMISSION_CHANGE',
  DOCUMENT_ACCESS_REVOKED: 'DOCUMENT_ACCESS_REVOKED',
  DOCUMENT_REVOKE: 'DOCUMENT_REVOKE',
  UNAUTHORIZED_ACCESS_ATTEMPT: 'UNAUTHORIZED_ACCESS_ATTEMPT',
  UNAUTHORIZED_DOWNLOAD_ATTEMPT: 'UNAUTHORIZED_DOWNLOAD_ATTEMPT',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  AUDIT_EXPORT: 'AUDIT_EXPORT',
  SECURITY_SCAN_RUN: 'SECURITY_SCAN_RUN',
});

const AUDIT_RESULTS = Object.freeze({
  SUCCESS: 'SUCCESS',
  FAILURE: 'FAILURE',
});

const AUDIT_SEVERITIES = Object.freeze({
  INFO: 'INFO',
  WARNING: 'WARNING',
  CRITICAL: 'CRITICAL',
});

const ACTION_SEVERITY_MAP = Object.freeze({
  [AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS]: AUDIT_SEVERITIES.INFO,
  [AUDIT_ACTIONS.AUTH_REGISTER_SUCCESS]: AUDIT_SEVERITIES.INFO,
  [AUDIT_ACTIONS.AUTH_LOGOUT]: AUDIT_SEVERITIES.INFO,
  [AUDIT_ACTIONS.AUTH_LOGIN_FAILURE]: AUDIT_SEVERITIES.WARNING,
  [AUDIT_ACTIONS.DOCUMENT_UPLOAD]: AUDIT_SEVERITIES.INFO,
  [AUDIT_ACTIONS.DOCUMENT_VIEW]: AUDIT_SEVERITIES.INFO,
  [AUDIT_ACTIONS.DOCUMENT_DOWNLOAD]: AUDIT_SEVERITIES.INFO,
  [AUDIT_ACTIONS.DOCUMENT_SHARE]: AUDIT_SEVERITIES.INFO,
  [AUDIT_ACTIONS.DOCUMENT_PERMISSION_CHANGE]: AUDIT_SEVERITIES.WARNING,
  [AUDIT_ACTIONS.DOCUMENT_DELETE]: AUDIT_SEVERITIES.WARNING,
  [AUDIT_ACTIONS.DOCUMENT_ACCESS_REVOKED]: AUDIT_SEVERITIES.CRITICAL,
  [AUDIT_ACTIONS.DOCUMENT_REVOKE]: AUDIT_SEVERITIES.CRITICAL,
  [AUDIT_ACTIONS.UNAUTHORIZED_ACCESS_ATTEMPT]: AUDIT_SEVERITIES.CRITICAL,
  [AUDIT_ACTIONS.UNAUTHORIZED_DOWNLOAD_ATTEMPT]: AUDIT_SEVERITIES.CRITICAL,
  [AUDIT_ACTIONS.PERMISSION_DENIED]: AUDIT_SEVERITIES.CRITICAL,
  [AUDIT_ACTIONS.AUDIT_EXPORT]: AUDIT_SEVERITIES.INFO,
  [AUDIT_ACTIONS.SECURITY_SCAN_RUN]: AUDIT_SEVERITIES.INFO,
});

function getSeverityForAction(action) {
  return ACTION_SEVERITY_MAP[action] || AUDIT_SEVERITIES.INFO;
}

const auditLogSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    sequence: {
      type: Number,
      default: null,
      index: true,
    },
    actor: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      email: {
        type: String,
        trim: true,
        lowercase: true,
        default: null,
      },
      fullName: {
        type: String,
        trim: true,
        default: null,
      },
      role: {
        type: String,
        trim: true,
        default: null,
      },
    },
    action: {
      type: String,
      required: true,
      enum: Object.values(AUDIT_ACTIONS),
    },
    result: {
      type: String,
      required: true,
      enum: Object.values(AUDIT_RESULTS),
      default: AUDIT_RESULTS.SUCCESS,
    },
    severity: {
      type: String,
      required: true,
      enum: Object.values(AUDIT_SEVERITIES),
      default: AUDIT_SEVERITIES.INFO,
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    recipient: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      email: {
        type: String,
        trim: true,
        lowercase: true,
        default: null,
      },
    },
    timestamp: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    previousHash: {
      type: String,
      default: null,
    },
    entryHash: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

auditLogSchema.index({ action: 1, timestamp: -1 });
auditLogSchema.index({ 'actor.userId': 1, timestamp: -1 });
auditLogSchema.index({ 'actor.email': 1, timestamp: -1 });
auditLogSchema.index({ documentId: 1, timestamp: -1 });
auditLogSchema.index({ 'recipient.userId': 1, timestamp: -1 });
auditLogSchema.index({ severity: 1, timestamp: -1 });
auditLogSchema.index({ result: 1, timestamp: -1 });
auditLogSchema.index({ entryHash: 1 });
auditLogSchema.index({ timestamp: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

module.exports = {
  AuditLog,
  AUDIT_ACTIONS,
  AUDIT_RESULTS,
  AUDIT_SEVERITIES,
  getSeverityForAction,
};
