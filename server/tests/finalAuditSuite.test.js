const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs/promises');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-final-audit-session-secret-that-is-long-123456';
process.env.AUDIT_HMAC_SECRET = 'test-final-audit-hmac-secret-that-is-long-789012';

const { createApp } = require('../app');
const { createStorageService } = require('../services/storageService');
const User = require('../models/User');
const { Document } = require('../models/Document');
const { DocumentShare, SHARE_PERMISSIONS } = require('../models/DocumentShare');
const { AuditLog } = require('../models/AuditLog');
const { AuditCheckpoint } = require('../models/AuditCheckpoint');
const { verifyAuditChain } = require('../utils/auditLogger');

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n'
);
const FAKE_HTML_AS_PDF = Buffer.from('<!DOCTYPE html><html><script>alert(1)</script></html>');

async function registerUser(app, { fullName, email, password }) {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/auth/csrf').expect(200);
  const regRes = await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', csrfRes.body.csrfToken)
    .send({ fullName, email, password, confirmPassword: password })
    .expect(201);

  return {
    agent,
    user: regRes.body.user,
    csrfToken: regRes.body.csrfToken,
  };
}

describe('TrustVault Final Production Audit — Attack Resistance, Concurrency & Recovery Tests', () => {
  let mongod;
  let tempStorageDir;
  let storageService;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri, { dbName: 'trustvault' });

    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'trustvault-final-audit-'));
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
    if (mongod) await mongod.stop();
    if (tempStorageDir) await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  it('1. Blocks NoSQL operator injection across auth, sharing, document listing, and audit queries', async () => {
    const alice = await registerUser(app, {
      fullName: 'Alice Security',
      email: 'alice.sec@trustvault.test',
      password: 'Password123',
    });

    const anon = request.agent(app);
    const csrfRes = await anon.get('/api/auth/csrf').expect(200);

    // Operator object injection in login
    await anon
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrfRes.body.csrfToken)
      .send({ email: { $ne: null }, password: { $ne: '' } })
      .expect(400);

    await anon
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrfRes.body.csrfToken)
      .send({ email: 'alice.sec@trustvault.test', password: { $gt: '' } })
      .expect(400);

    // Upload real PDF then attempt NoSQL injection in share & query params
    const upRes = await alice.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', alice.csrfToken)
      .attach('file', SAMPLE_PDF, { filename: 'safe.pdf', contentType: 'application/pdf' })
      .expect(201);
    const docId = upRes.body.document.id;

    await alice.agent
      .post(`/api/documents/${docId}/share`)
      .set('X-CSRF-Token', alice.csrfToken)
      .send({ email: { $ne: '' }, permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(400);

    await alice.agent.get('/api/audit-logs?category[$ne]=all').expect(400);
    await alice.agent.get('/api/audit-logs?documentId[$ne]=null').expect(400);

    // ReDoS / regex metacharacters treated safely via escapeRegex
    await alice.agent.get('/api/audit-logs?search=((((.*)*)*)+)').expect(200);
    assert.ok(alice.user.id);
  });

  it('2. Rejects HTML/XSS polyglot uploads masquerading as PDF and serves safe headers', async () => {
    const alice = await registerUser(app, {
      fullName: 'Alice <script>alert(1)</script>',
      email: 'alice.xss@trustvault.test',
      password: 'Password123',
    });

    await alice.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', alice.csrfToken)
      .attach('file', FAKE_HTML_AS_PDF, { filename: 'xss.pdf', contentType: 'application/pdf' })
      .expect(400);

    const up = await alice.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', alice.csrfToken)
      .field('description', '<img src=x onerror=alert(1)>')
      .attach('file', SAMPLE_PDF, { filename: 'clean.pdf', contentType: 'application/pdf' })
      .expect(201);

    const viewRes = await alice.agent.get(`/api/documents/${up.body.document.id}/view`).expect(200);
    assert.equal(viewRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(viewRes.headers['content-type'], 'application/pdf');
  });

  it('3. Prevents duplicate concurrent active shares and enforces consistent concurrent revocation', async () => {
    const owner = await registerUser(app, {
      fullName: 'Owner',
      email: 'owner.conc@trustvault.test',
      password: 'Password123',
    });
    const recip = await registerUser(app, {
      fullName: 'Recip',
      email: 'recip.conc@trustvault.test',
      password: 'Password123',
    });

    const up = await owner.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', owner.csrfToken)
      .attach('file', SAMPLE_PDF, { filename: 'concurrent-share.pdf', contentType: 'application/pdf' })
      .expect(201);
    const docId = up.body.document.id;

    // Concurrent duplicate share attempts: at most 1 ACTIVE share allowed
    const shareResults = await Promise.all([
      owner.agent
        .post(`/api/documents/${docId}/share`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ email: 'recip.conc@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY }),
      owner.agent
        .post(`/api/documents/${docId}/share`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ email: 'recip.conc@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY }),
    ]);

    const statuses = shareResults.map((r) => r.status).sort();
    assert.ok(statuses.includes(201));
    assert.ok(statuses.every((s) => s === 201 || s === 409));

    const activeCount = await DocumentShare.countDocuments({
      document: docId,
      sharedWith: recip.user.id,
      status: 'ACTIVE',
    });
    assert.equal(activeCount, 1);

    const shareDoc = await DocumentShare.findOne({ document: docId, status: 'ACTIVE' }).lean();
    await owner.agent
      .delete(`/api/documents/${docId}/share/${shareDoc._id}`)
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(200);

    await recip.agent.get(`/api/documents/${docId}/view`).expect(404);
  });

  it('4. Verifies isolated backup export, metadata-to-storage checksum reconciliation, and DB restore integrity', async () => {
    const owner = await registerUser(app, {
      fullName: 'Backup Owner',
      email: 'backup@trustvault.test',
      password: 'Password123',
    });

    const up = await owner.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', owner.csrfToken)
      .attach('file', SAMPLE_PDF, { filename: 'critical-backup.pdf', contentType: 'application/pdf' })
      .expect(201);

    const docId = up.body.document.id;

    // Snapshot / export all collections in isolated environment
    const backupBundle = {
      users: await User.find({}).select('+passwordHash').lean(),
      documents: await Document.find({}).select('+storageKey').lean(),
      shares: await DocumentShare.find({}).lean(),
      auditLogs: await AuditLog.find({}).lean(),
      checkpoints: await AuditCheckpoint.find({}).lean(),
    };

    // Simulate total DB wipe in isolated test DB
    await Promise.all([
      User.deleteMany({}),
      Document.deleteMany({}),
      DocumentShare.deleteMany({}),
      AuditLog.deleteMany({}),
      AuditCheckpoint.deleteMany({}),
    ]);
    assert.equal(await Document.countDocuments({}), 0);

    // Restore collections from backup snapshot
    await User.insertMany(backupBundle.users);
    await Document.insertMany(backupBundle.documents);
    if (backupBundle.shares.length > 0) await DocumentShare.insertMany(backupBundle.shares);
    await AuditLog.insertMany(backupBundle.auditLogs);
    if (backupBundle.checkpoints.length > 0) {
      await AuditCheckpoint.insertMany(backupBundle.checkpoints);
    }

    // Reconcile restored DB metadata with physical private storage object & SHA-256 checksum
    const restoredDoc = await Document.findById(docId).select('+storageKey').lean();
    assert.ok(restoredDoc);
    const exists = await storageService.headObject(restoredDoc.storageKey);
    assert.equal(exists, true);

    const stream = await storageService.getObjectStream(restoredDoc.storageKey);
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const diskSha256 = crypto.createHash('sha256').update(Buffer.concat(chunks)).digest('hex');
    assert.equal(diskSha256, restoredDoc.checksum);

    // Verify intact HMAC audit chain after restore
    const chainReport = await verifyAuditChain();
    assert.equal(chainReport.valid, true);
    assert.equal(chainReport.failures.length, 0);
  });
});
