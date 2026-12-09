const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('path');
const fs = require('fs/promises');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-phase5-session-secret-that-is-long-123456';
process.env.AUDIT_HMAC_SECRET = 'test-phase5-audit-hmac-secret-that-is-long-7890';

const { createApp } = require('../app');
const { createStorageService } = require('../services/storageService');
const User = require('../models/User');
const { Document } = require('../models/Document');
const { AuditLog, AUDIT_ACTIONS } = require('../models/AuditLog');
const { AuditCheckpoint } = require('../models/AuditCheckpoint');
const { SecurityScanReport } = require('../models/SecurityScanReport');

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n'
);

async function registerUser(app, { fullName, email, password }) {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/auth/csrf').expect(200);
  const regRes = await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', csrfRes.body.csrfToken)
    .send({
      fullName,
      email,
      password,
      confirmPassword: password,
    })
    .expect(201);

  return {
    agent,
    user: regRes.body.user,
    csrfToken: regRes.body.csrfToken,
  };
}

describe('TrustVault Phase 5 Security Center & Isolated Vulnerability Assessment', () => {
  let mongod;
  let tempStorageDir;
  let storageService;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri, { dbName: 'trustvault' });

    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'trustvault-p5-storage-'));
    storageService = createStorageService({
      forceLocal: true,
      localBaseDir: tempStorageDir,
    });

    app = createApp({
      mongoClient: mongoose.connection.getClient(),
      sessionSecret: process.env.SESSION_SECRET,
      isProduction: false,
      clientOrigin: 'http://localhost:5173',
      storageService,
    });
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Document.deleteMany({}),
      AuditLog.deleteMany({}),
      AuditCheckpoint.deleteMany({}),
      SecurityScanReport.deleteMany({}),
      mongoose.connection.db.collection('sessions').deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
    if (tempStorageDir) {
      await fs.rm(tempStorageDir, { recursive: true, force: true });
    }
  });

  it('Enforces auth + CSRF, avoids fake initial results, executes real G1-G5 & SEC checks in isolation, and exports Markdown report', async () => {
    // 1. Unauthenticated requests rejected
    await request(app).get('/api/security/reports/latest').expect(401);
    await request(app).post('/api/security/scan').expect(401);
    await request(app).get('/api/security/report-markdown').expect(401);

    const tester = await registerUser(app, {
      fullName: 'Security Reviewer',
      email: 'sec5@trustvault.test',
      password: 'Password123',
    });

    // Plant a production-like user document in parent DB to verify scan isolation
    const uploadRes = await tester.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', tester.csrfToken)
      .attach('file', SAMPLE_PDF, {
        filename: 'real-production-doc.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    const parentDocId = uploadRes.body.document.id;

    // 2. Initial state has NO fake pass results (all NOT RUN)
    const initialRes = await tester.agent.get('/api/security/reports/latest').expect(200);
    assert.equal(initialRes.body.hasRun, false);
    assert.equal(initialRes.body.latestReport, null);
    assert.equal(initialRes.body.catalog.tests.length, 18);
    assert.ok(initialRes.body.catalog.tests.every((t) => t.status === 'NOT RUN'));

    await tester.agent.get('/api/security/report-markdown').expect(404);

    // 3. POST /api/security/scan requires CSRF
    await tester.agent.post('/api/security/scan').send({}).expect(403);

    // 4. Execute isolated scan via subprocess
    const scanRes = await tester.agent
      .post('/api/security/scan')
      .set('X-CSRF-Token', tester.csrfToken)
      .send({})
      .expect(201);

    const report = scanRes.body.report;
    assert.ok(report.scanId);
    assert.equal(report.environment, 'isolated-memory-sandbox');
    assert.equal(report.status, 'COMPLETED');
    assert.equal(report.summary.total, 18);
    assert.equal(report.summary.passed, 18);
    assert.equal(report.summary.failed, 0);
    assert.equal(report.summary.notRun, 0);
    assert.ok(report.durationMs > 0);
    assert.equal(report.categories.length, 6);
    assert.ok(report.threatCoverage.every((t) => t.status === 'COVERED_PASS'));

    // 5. Verify parent database real user document was NEVER touched/deleted by sandbox tests
    const intactDoc = await Document.findById(parentDocId).lean();
    assert.ok(intactDoc);
    assert.equal(intactDoc.originalName, 'real-production-doc.pdf');

    // 6. Verify SECURITY_SCAN_RUN recorded in AuditLog
    const auditScan = await AuditLog.findOne({ action: AUDIT_ACTIONS.SECURITY_SCAN_RUN }).lean();
    assert.ok(auditScan);

    // 7. Fetch latest, history lookup, and Markdown download
    const afterLatest = await tester.agent.get('/api/security/reports/latest').expect(200);
    assert.equal(afterLatest.body.hasRun, true);
    assert.equal(afterLatest.body.latestReport.scanId, report.scanId);
    assert.equal(afterLatest.body.history.length, 1);

    await tester.agent.get(`/api/security/reports/${report.scanId}`).expect(200);

    const mdDownload = await tester.agent
      .get('/api/security/report-markdown?download=true')
      .expect(200);
    assert.equal(mdDownload.headers['x-content-type-options'], 'nosniff');
    assert.ok(mdDownload.text.includes('G1 Unauthorized Access Prevention'));
    assert.ok(mdDownload.text.includes('18 PASS'));
  });
});
