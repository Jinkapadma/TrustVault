const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('path');
const fs = require('fs/promises');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-phase4-session-secret-that-is-long-123456';
process.env.AUDIT_HMAC_SECRET = 'test-phase4-audit-hmac-secret-that-is-long-7890';

const { createApp } = require('../app');
const { createStorageService } = require('../services/storageService');
const User = require('../models/User');
const { Document } = require('../models/Document');
const { DocumentShare, SHARE_PERMISSIONS } = require('../models/DocumentShare');
const { AuditLog, AUDIT_ACTIONS, AUDIT_RESULTS } = require('../models/AuditLog');
const { AuditCheckpoint } = require('../models/AuditCheckpoint');
const { recordAuditEvent, verifyAuditChain } = require('../utils/auditLogger');

const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n');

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

async function uploadPdf(userCtx, filename = 'phase4-sample.pdf') {
  const res = await userCtx.agent
    .post('/api/documents/upload')
    .set('X-CSRF-Token', userCtx.csrfToken)
    .attach('file', SAMPLE_PDF, {
      filename,
      contentType: 'application/pdf',
    })
    .expect(201);
  return res.body.document;
}

describe('TrustVault Phase 4 Audit Trail, Activity Monitoring & Security Verification API', () => {
  let mongod;
  let tempStorageDir;
  let storageService;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri, { dbName: 'trustvault' });

    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'trustvault-p4-storage-'));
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
      DocumentShare.deleteMany({}),
      AuditLog.deleteMany({}),
      AuditCheckpoint.deleteMany({}),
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

  it('1-9. Records authentication, document, sharing, revocation, and unauthorized security attempts accurately', async () => {
    const adminCtx = await registerUser(app, {
      fullName: 'Audit Admin',
      email: 'admin4@trustvault.test',
      password: 'Password123',
    });
    await User.updateOne({ _id: adminCtx.user.id }, { $set: { role: 'admin' } });

    const userA = await registerUser(app, {
      fullName: 'Alice Owner',
      email: 'alice4@trustvault.test',
      password: 'Password123',
    });
    const userB = await registerUser(app, {
      fullName: 'Bob Recipient',
      email: 'bob4@trustvault.test',
      password: 'Password123',
    });

    // 3. Failed login
    const badAgent = request.agent(app);
    const badCsrf = await badAgent.get('/api/auth/csrf').expect(200);
    await badAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', badCsrf.body.csrfToken)
      .send({ email: 'alice4@trustvault.test', password: 'WrongPassword123' })
      .expect(401);

    // 2. Successful login
    const loginCsrf = await badAgent.get('/api/auth/csrf').expect(200);
    await badAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', loginCsrf.body.csrfToken)
      .send({ email: 'alice4@trustvault.test', password: 'Password123' })
      .expect(200);

    // 1. Upload creates exactly one logical audit event
    const doc = await uploadPdf(userA, 'financial-q4.pdf');
    const uploadCount = await AuditLog.countDocuments({
      documentId: doc.id,
      action: AUDIT_ACTIONS.DOCUMENT_UPLOAD,
    });
    assert.equal(uploadCount, 1);

    // 6. Share document (VIEW_ONLY)
    const shareRes = await userA.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ email: 'bob4@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(201);
    const shareId = shareRes.body.share.id;

    // 4. Document preview
    await userB.agent.get(`/api/documents/${doc.id}/view`).expect(200);

    // 9a. Unauthorized download attempt on VIEW_ONLY share
    await userB.agent.get(`/api/documents/${doc.id}/download`).expect(403);

    // 7. Permission change to VIEW_AND_DOWNLOAD
    await userA.agent
      .patch(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
      .expect(200);

    // 5. Document download
    await userB.agent.get(`/api/documents/${doc.id}/download`).expect(200);

    // 9b. Permission denied on recipient trying to manage shares
    await userB.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ email: 'admin4@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(403);

    // 8. Revocation
    await userA.agent
      .delete(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .expect(200);

    // 9c. Unauthorized access attempt after revocation
    await userB.agent.get(`/api/documents/${doc.id}/view`).expect(404);

    // Assert every required action type & result exists
    const allLogs = await AuditLog.find({}).sort({ sequence: 1 }).lean();
    const actions = allLogs.map((l) => l.action);

    assert.ok(actions.includes(AUDIT_ACTIONS.AUTH_LOGIN_FAILURE));
    assert.ok(actions.includes(AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS));
    assert.ok(actions.includes(AUDIT_ACTIONS.DOCUMENT_UPLOAD));
    assert.ok(actions.includes(AUDIT_ACTIONS.DOCUMENT_VIEW));
    assert.ok(actions.includes(AUDIT_ACTIONS.DOCUMENT_DOWNLOAD));
    assert.ok(actions.includes(AUDIT_ACTIONS.DOCUMENT_SHARE));
    assert.ok(actions.includes(AUDIT_ACTIONS.DOCUMENT_PERMISSION_CHANGE));
    assert.ok(actions.includes(AUDIT_ACTIONS.DOCUMENT_ACCESS_REVOKED));
    assert.ok(actions.includes(AUDIT_ACTIONS.UNAUTHORIZED_DOWNLOAD_ATTEMPT));
    assert.ok(actions.includes(AUDIT_ACTIONS.PERMISSION_DENIED));
    assert.ok(actions.includes(AUDIT_ACTIONS.UNAUTHORIZED_ACCESS_ATTEMPT));

    const failedLogin = allLogs.find((l) => l.action === AUDIT_ACTIONS.AUTH_LOGIN_FAILURE);
    assert.equal(failedLogin.result, AUDIT_RESULTS.FAILURE);
    assert.equal(failedLogin.severity, 'WARNING');
  });

  it('10-16. Enforces append-only APIs, owner scoping, pagination, filters, and safe CSV export', async () => {
    const adminCtx = await registerUser(app, {
      fullName: 'Audit Admin',
      email: 'admin10@trustvault.test',
      password: 'Password123',
    });
    await User.updateOne({ _id: adminCtx.user.id }, { $set: { role: 'admin' } });

    const userA = await registerUser(app, {
      fullName: 'User Alpha',
      email: 'alpha10@trustvault.test',
      password: 'Password123',
    });
    const userB = await registerUser(app, {
      fullName: 'User Beta',
      email: 'beta10@trustvault.test',
      password: 'Password123',
    });

    const docA1 = await uploadPdf(userA, '=EVIL_FORMULA_NAME.pdf');
    const docA2 = await uploadPdf(userA, 'alpha-report-2.pdf');
    const docB = await uploadPdf(userB, 'beta-secret-private.pdf');

    const docBLog = await AuditLog.findOne({ documentId: docB.id }).lean();

    // 10-11. No edit or delete endpoints exist on audit records
    await userA.agent
      .put(`/api/audit-logs/${docBLog._id}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ action: 'TAMPER' })
      .expect(404);
    await userA.agent
      .patch(`/api/audit-logs/${docBLog._id}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ action: 'TAMPER' })
      .expect(404);
    await userA.agent
      .delete(`/api/audit-logs/${docBLog._id}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .expect(404);

    // 12. User A cannot view User B's private document audit history
    const listA = await userA.agent.get('/api/audit-logs?limit=50').expect(200);
    assert.ok(
      listA.body.logs.every((l) => l.documentName !== 'beta-secret-private.pdf'),
      'User B private document must not appear in User A audit list'
    );
    await userA.agent.get(`/api/audit-logs?documentId=${docB.id}`).expect(403);
    await userA.agent.get(`/api/audit-logs/${docBLog._id}`).expect(403);

    // 13. Authorized owner can view own document history & summary
    const ownerDocRes = await userA.agent
      .get(`/api/audit-logs?documentId=${docA2.id}`)
      .expect(200);
    assert.equal(ownerDocRes.body.logs.length, 1);
    assert.equal(ownerDocRes.body.logs[0].documentName, 'alpha-report-2.pdf');

    const summaryA = await userA.agent.get('/api/audit-logs/summary?range=30d').expect(200);
    assert.ok(summaryA.body.stats.totalEvents >= 3);
    assert.equal(summaryA.body.trends.totalEvents, null);

    // 14. Pagination works
    const page1 = await userA.agent.get('/api/audit-logs?page=1&limit=2').expect(200);
    const page2 = await userA.agent.get('/api/audit-logs?page=2&limit=2').expect(200);
    assert.equal(page1.body.logs.length, 2);
    assert.ok(page2.body.logs.length >= 1);
    assert.notEqual(page1.body.logs[0].id, page2.body.logs[0].id);

    // 15. Filters return matching records
    const uploadOnly = await userA.agent
      .get('/api/audit-logs?category=upload&search=alpha-report-2')
      .expect(200);
    assert.equal(uploadOnly.body.logs.length, 1);
    assert.equal(uploadOnly.body.logs[0].documentName, 'alpha-report-2.pdf');

    // Admin can view global logs
    const adminList = await adminCtx.agent.get('/api/audit-logs?limit=50').expect(200);
    assert.ok(adminList.body.logs.some((l) => l.documentName === 'beta-secret-private.pdf'));

    // 16. CSV export works, neutralizes formula injection, and records AUDIT_EXPORT
    const exportRes = await userA.agent.get('/api/audit-logs/export?range=30d').expect(200);
    assert.ok(exportRes.headers['content-type'].includes('text/csv'));
    assert.ok(exportRes.text.includes("'=EVIL_FORMULA_NAME.pdf"));
    assert.ok(!exportRes.text.includes('beta-secret-private.pdf'));

    const exportAudit = await AuditLog.findOne({
      'actor.userId': userA.user.id,
      action: AUDIT_ACTIONS.AUDIT_EXPORT,
    }).lean();
    assert.ok(exportAudit);
    assert.ok(docA1.id);
  });

  it('17-22. Verifies intact chain, detects tampering & missing entries, keeps concurrent writes safe, rejects duplicate eventIds, and handles audit persistence failure', async () => {
    const adminCtx = await registerUser(app, {
      fullName: 'Chain Admin',
      email: 'admin17@trustvault.test',
      password: 'Password123',
    });
    await User.updateOne({ _id: adminCtx.user.id }, { $set: { role: 'admin' } });

    const userA = await registerUser(app, {
      fullName: 'Concurrent User',
      email: 'concurrent@trustvault.test',
      password: 'Password123',
    });

    // 20. Concurrent audit writes do not corrupt chain ordering
    await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        recordAuditEvent({
          actor: {
            userId: userA.user.id,
            email: userA.user.email,
            fullName: userA.user.fullName,
            role: 'user',
          },
          action: AUDIT_ACTIONS.DOCUMENT_VIEW,
          metadata: { originalName: `concurrent-doc-${idx}.pdf`, batchIndex: idx },
        })
      )
    );

    const ordered = await AuditLog.find({ sequence: { $ne: null } })
      .sort({ sequence: 1 })
      .lean();
    assert.equal(ordered.length, 12); // 2 registrations + 10 concurrent views
    ordered.forEach((entry, idx) => {
      assert.equal(entry.sequence, idx + 1);
    });

    // 21. Duplicate eventId is rejected without breaking chain
    const dupId = 'unique-logical-event-001';
    await recordAuditEvent({
      eventId: dupId,
      actor: { userId: userA.user.id, email: userA.user.email, role: 'user' },
      action: AUDIT_ACTIONS.DOCUMENT_VIEW,
      metadata: { originalName: 'once.pdf' },
    });

    await assert.rejects(
      () =>
        recordAuditEvent({
          eventId: dupId,
          actor: { userId: userA.user.id, email: userA.user.email, role: 'user' },
          action: AUDIT_ACTIONS.DOCUMENT_VIEW,
          metadata: { originalName: 'twice.pdf' },
        }),
      (err) => err.code === 'DUPLICATE_AUDIT_EVENT'
    );

    // 17. Ordinary user cannot call /api/audit-logs/verify; admin verifies intact chain
    await userA.agent.get('/api/audit-logs/verify').expect(403);
    const verifyOk = await adminCtx.agent.get('/api/audit-logs/verify').expect(200);
    assert.equal(verifyOk.body.valid, true);
    // 2 registrations + 10 concurrent + 1 unique + 1 PERMISSION_DENIED from verify attempt = 14
    assert.equal(verifyOk.body.verifiedCount, 14);

    // 22. Audit persistence failure rolls back document upload cleanly
    const originalAuditCreate = AuditLog.create.bind(AuditLog);
    AuditLog.create = async () => {
      throw new Error('Simulated audit collection write failure');
    };
    try {
      await userA.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', userA.csrfToken)
        .attach('file', SAMPLE_PDF, {
          filename: 'rollback-check.pdf',
          contentType: 'application/pdf',
        })
        .expect(500);
    } finally {
      AuditLog.create = originalAuditCreate;
    }

    const rolledBackDoc = await Document.findOne({ originalName: 'rollback-check.pdf' }).lean();
    assert.equal(rolledBackDoc, null);

    // 19a. Missing trailing entry detected via independent AuditCheckpoint
    const lastEntry = await AuditLog.findOne({ sequence: 14 }).lean();
    await AuditLog.collection.deleteOne({ _id: lastEntry._id });
    const missingTailRes = await adminCtx.agent.get('/api/audit-logs/verify').expect(409);
    assert.equal(missingTailRes.body.valid, false);
    assert.ok(missingTailRes.body.missingCount >= 1);

    // Re-insert tail entry to test middle deletion and modification cleanly
    await AuditLog.collection.insertOne(lastEntry);
    await adminCtx.agent.get('/api/audit-logs/verify').expect(200);

    // 19b. Missing middle entry detected via sequence gap & previousHash break
    await AuditLog.collection.deleteOne({ sequence: 6 });
    const missingMidRes = await verifyAuditChain();
    assert.equal(missingMidRes.valid, false);
    assert.ok(missingMidRes.failures.some((f) => f.sequence === 6));

    // 18. Modified entry is detected
    await AuditLog.collection.updateOne(
      { sequence: 3 },
      { $set: { 'metadata.originalName': 'tampered-record.pdf' } }
    );
    const modifiedRes = await adminCtx.agent.get('/api/audit-logs/verify').expect(409);
    assert.equal(modifiedRes.body.valid, false);
    assert.ok(modifiedRes.body.failures.some((f) => f.sequence === 3));
  });
});
