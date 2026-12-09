const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const { SecurityScanReport } = require('../models/SecurityScanReport');
const {
  executeSecurityScan,
  formatSecurityReportMarkdown,
  getSecurityCatalogOverview,
} = require('../services/securityAssessmentService');

const router = express.Router();

const isTestEnv = () => process.env.NODE_ENV === 'test';

const securityScanLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTestEnv() ? 1000 : 12),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many security scans requested. Please wait a few minutes before trying again.',
  },
});

function serializeReport(doc) {
  if (!doc) return null;
  return {
    id: doc._id ? doc._id.toString() : doc.scanId,
    scanId: doc.scanId,
    triggeredBy: doc.triggeredBy || null,
    environment: doc.environment,
    status: doc.status,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    durationMs: doc.durationMs,
    summary: doc.summary,
    categories: doc.categories || [],
    threatCoverage: doc.threatCoverage || [],
    tests: doc.tests || [],
    disclaimer: doc.disclaimer,
  };
}

// GET /api/security/reports/latest
router.get('/reports/latest', requireAuth, async (req, res, next) => {
  try {
    const latest = await SecurityScanReport.findOne({}).sort({ completedAt: -1 }).lean();
    const history = await SecurityScanReport.find({})
      .sort({ completedAt: -1 })
      .limit(10)
      .select('scanId status completedAt durationMs summary triggeredBy environment')
      .lean();

    return res.status(200).json({
      hasRun: Boolean(latest),
      latestReport: serializeReport(latest),
      history: history.map((item) => ({
        scanId: item.scanId,
        status: item.status,
        completedAt: item.completedAt,
        durationMs: item.durationMs,
        summary: item.summary,
        triggeredByEmail: item.triggeredBy?.email || null,
        environment: item.environment,
      })),
      catalog: getSecurityCatalogOverview(),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/security/reports/:scanId
router.get('/reports/:scanId', requireAuth, async (req, res, next) => {
  try {
    const report = await SecurityScanReport.findOne({ scanId: req.params.scanId }).lean();
    if (!report) {
      return res.status(404).json({ error: 'Security scan report not found.' });
    }
    return res.status(200).json({ report: serializeReport(report) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/security/scan (Run real isolated security assessment suite)
router.post('/scan', requireAuth, verifyCsrf, securityScanLimiter, async (req, res, next) => {
  try {
    const report = await executeSecurityScan({
      triggerUser: req.user,
      req,
    });

    const history = await SecurityScanReport.find({})
      .sort({ completedAt: -1 })
      .limit(10)
      .select('scanId status completedAt durationMs summary triggeredBy environment')
      .lean();

    return res.status(201).json({
      report: serializeReport(report),
      markdown: formatSecurityReportMarkdown(report),
      history: history.map((item) => ({
        scanId: item.scanId,
        status: item.status,
        completedAt: item.completedAt,
        durationMs: item.durationMs,
        summary: item.summary,
        triggeredByEmail: item.triggeredBy?.email || null,
        environment: item.environment,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/security/report-markdown (View or download latest SECURITY_TEST_REPORT.md)
router.get('/report-markdown', requireAuth, async (req, res, next) => {
  try {
    const latest = await SecurityScanReport.findOne({}).sort({ completedAt: -1 }).lean();
    if (!latest) {
      return res.status(404).json({
        error: 'No security scan has been executed yet. Run a scan to generate SECURITY_TEST_REPORT.md.',
      });
    }

    const markdown = formatSecurityReportMarkdown(latest);
    if (req.query.download === 'true') {
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="SECURITY_TEST_REPORT.md"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(markdown);
    }

    return res.status(200).json({ markdown, scanId: latest.scanId });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
