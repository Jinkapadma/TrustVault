const mongoose = require('mongoose');

const testResultSchema = new mongoose.Schema(
  {
    requirementId: { type: String, required: true },
    category: {
      type: String,
      required: true,
      enum: ['G1', 'G2', 'G3', 'G4', 'G5', 'ADDITIONAL'],
    },
    name: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['PASS', 'FAIL', 'NOT RUN'],
    },
    executionTimeMs: { type: Number, required: true, default: 0 },
    severity: {
      type: String,
      required: true,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'],
      default: 'HIGH',
    },
    evidence: { type: String, default: null },
    errorDetails: { type: String, default: null },
    recommendation: { type: String, default: null },
  },
  { _id: false }
);

const categorySummarySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    total: { type: Number, required: true, default: 0 },
    passed: { type: Number, required: true, default: 0 },
    failed: { type: Number, required: true, default: 0 },
    notRun: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const threatCoverageSchema = new mongoose.Schema(
  {
    threat: { type: String, required: true },
    category: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['COVERED_PASS', 'EXPOSED_FAIL', 'UNVERIFIED'],
    },
    checkedControls: [{ type: String }],
  },
  { _id: false }
);

const securityScanReportSchema = new mongoose.Schema(
  {
    scanId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    triggeredBy: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      email: { type: String, trim: true, lowercase: true, default: null },
      fullName: { type: String, trim: true, default: null },
    },
    environment: {
      type: String,
      required: true,
      default: 'isolated-memory-sandbox',
    },
    status: {
      type: String,
      required: true,
      enum: ['COMPLETED', 'PARTIAL', 'FAILED'],
      default: 'COMPLETED',
    },
    startedAt: { type: Date, required: true },
    completedAt: { type: Date, required: true },
    durationMs: { type: Number, required: true, default: 0 },
    summary: {
      total: { type: Number, required: true, default: 0 },
      passed: { type: Number, required: true, default: 0 },
      failed: { type: Number, required: true, default: 0 },
      notRun: { type: Number, required: true, default: 0 },
    },
    categories: [categorySummarySchema],
    threatCoverage: [threatCoverageSchema],
    tests: [testResultSchema],
    disclaimer: {
      type: String,
      default:
        'Results reflect executed automated checks in an isolated sandbox database and temporary storage, not formal security certification.',
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

securityScanReportSchema.index({ completedAt: -1 });
securityScanReportSchema.index({ 'triggeredBy.userId': 1, completedAt: -1 });

const SecurityScanReport = mongoose.model('SecurityScanReport', securityScanReportSchema);

module.exports = { SecurityScanReport };
