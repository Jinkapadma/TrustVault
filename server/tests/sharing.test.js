const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('path');
const fs = require('fs/promises');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-phase3-session-secret-that-is-long-123456';
process.env.AUDIT_HMAC_SECRET = 'test-phase3-audit-hmac-secret-that-is-long-7890';

const { createApp } = require('../app');
const { createStorageService } = require('../services/storageService');
const User = require('../models/User');
const { Document } = require('../models/Document');
const { DocumentShare, SHARE_PERMISSIONS, SHARE_STATUSES } = require('../models/DocumentShare');
const { AuditLog, AUDIT_ACTIONS } = require('../models/AuditLog');
const { AuditCheckpoint } = require('../models/AuditCheckpoint');
const { verifyAuditChain } = require('../utils/auditLogger');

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

async function uploadSamplePdf(userCtx, filename = 'confidential.pdf') {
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

describe('TrustVault Phase 3 Secure Document Sharing, Access Control & Tamper-Evident Audit API', () => {
  let mongod;
  let tempStorageDir;
  let storageService;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri, { dbName: 'trustvault' });

    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'trustvault-p3-storage-'));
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

  it('1-5 & 18. Shares with User B (VIEW_ONLY vs VIEW_AND_DOWNLOAD), enforces download restriction, and exposes no public URLs/keys', async () => {
    const userA = await registerUser(app, {
      fullName: 'Owner Alice',
      email: 'alice@trustvault.test',
      password: 'Password123',
    });
    const userB = await registerUser(app, {
      fullName: 'Recipient Bob',
      email: 'bob@trustvault.test',
      password: 'Password123',
    });

    const doc = await uploadSamplePdf(userA, 'contract.pdf');

    // Reject sharing with unregistered user
    await userA.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ email: 'stranger@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(404);

    // 1. User A shares with User B as VIEW_ONLY
    const shareRes = await userA.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ email: 'bob@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(201);

    const share = shareRes.body.share;
    assert.equal(share.permission, SHARE_PERMISSIONS.VIEW_ONLY);
    assert.equal(share.status, SHARE_STATUSES.ACTIVE);
    assert.equal(share.sharedWith.email, 'bob@trustvault.test');
    assert.equal(JSON.stringify(share).includes('storageKey'), false);
    assert.equal(JSON.stringify(share).includes('r2.cloudflarestorage.com'), false);

    // Prevent duplicate active share
    await userA.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ email: 'bob@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
      .expect(409);

    // 2. User B sees the document in Shared With Me
    const sharedList = await userB.agent.get('/api/documents/shared-with-me').expect(200);
    assert.equal(sharedList.body.shares.length, 1);
    assert.equal(sharedList.body.shares[0].document.id, doc.id);
    assert.equal(sharedList.body.shares[0].owner.fullName, 'Owner Alice');
    assert.equal(sharedList.body.shares[0].permission, SHARE_PERMISSIONS.VIEW_ONLY);

    // 3. VIEW_ONLY user can preview
    const previewRes = await userB.agent.get(`/api/documents/${doc.id}/view`).expect(200);
    assert.equal(Buffer.compare(previewRes.body, SAMPLE_PDF), 0);

    // 4. VIEW_ONLY user CANNOT download (enforced by backend)
    const blockedDownload = await userB.agent
      .get(`/api/documents/${doc.id}/download`)
      .expect(403);
    assert.match(blockedDownload.body.error, /view only/i);

    // 5. Upgrade to VIEW_AND_DOWNLOAD and verify User B can preview AND download
    await userA.agent
      .patch(`/api/documents/${doc.id}/share/${share.id}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
      .expect(200);

    await userB.agent.get(`/api/documents/${doc.id}/view`).expect(200);
    const dlRes = await userB.agent.get(`/api/documents/${doc.id}/download`).expect(200);
    assert.equal(Buffer.compare(dlRes.body, SAMPLE_PDF), 0);
  });

  it('6-8. Recipient User B cannot share, escalate permission, or revoke their own access', async () => {
    const userA = await registerUser(app, {
      fullName: 'Owner Alice',
      email: 'owner6@trustvault.test',
      password: 'Password123',
    });
    const userB = await registerUser(app, {
      fullName: 'Recipient Bob',
      email: 'bob6@trustvault.test',
      password: 'Password123',
    });
    await registerUser(app, {
      fullName: 'Third Charlie',
      email: 'charlie6@trustvault.test',
      password: 'Password123',
    });

    const doc = await uploadSamplePdf(userA, 'policy.pdf');

    const shareRes = await userA.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ email: 'bob6@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(201);

    const shareId = shareRes.body.share.id;

    // 6. User B cannot share User A's document with Charlie
    await userB.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ email: 'charlie6@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(403);

    // 7. User B cannot change their own permission
    await userB.agent
      .patch(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
      .expect(403);

    // 8. User B cannot revoke their own access (or delete document)
    await userB.agent
      .delete(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userB.csrfToken)
      .expect(403);

    await userB.agent
      .delete(`/api/documents/${doc.id}`)
      .set('X-CSRF-Token', userB.csrfToken)
      .expect(404);
  });

  it('9-15. Owner can change permission & revoke; User B immediately loses access; old/guessed URLs & unauth blocked; history preserved', async () => {
    const userA = await registerUser(app, {
      fullName: 'Owner Alice',
      email: 'owner9@trustvault.test',
      password: 'Password123',
    });
    const userB = await registerUser(app, {
      fullName: 'Recipient Bob',
      email: 'bob9@trustvault.test',
      password: 'Password123',
    });

    const doc = await uploadSamplePdf(userA, 'roadmap.pdf');

    const shareRes = await userA.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ email: 'bob9@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
      .expect(201);

    const shareId = shareRes.body.share.id;

    // 9. Owner downgrades User B to VIEW_ONLY
    const patchRes = await userA.agent
      .patch(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(200);
    assert.equal(patchRes.body.share.permission, SHARE_PERMISSIONS.VIEW_ONLY);

    // Reject invalid permission
    await userA.agent
      .patch(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ permission: 'SUPER_ADMIN' })
      .expect(400);

    // Old download URL must immediately fail
    await userB.agent.get(`/api/documents/${doc.id}/download`).expect(403);

    // 10. Owner revokes User B's access
    const revokeRes = await userA.agent
      .delete(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .expect(200);
    assert.equal(revokeRes.body.share.status, SHARE_STATUSES.REVOKED);
    assert.ok(revokeRes.body.share.revokedAt);

    // 11-12. User B immediately loses Shared With Me, preview, and download on old API URLs
    const sharedAfter = await userB.agent.get('/api/documents/shared-with-me').expect(200);
    assert.equal(sharedAfter.body.shares.length, 0);

    await userB.agent.get(`/api/documents/${doc.id}/view`).expect(404);
    await userB.agent.get(`/api/documents/${doc.id}/download`).expect(404);

    // 13. Guessed ObjectIds do not bypass authorization
    const guessedDocId = new mongoose.Types.ObjectId().toString();
    await userB.agent.get(`/api/documents/${guessedDocId}/view`).expect(404);
    await userB.agent.get(`/api/documents/${guessedDocId}/download`).expect(404);

    // 14. Unauthenticated users cannot access shared documents or share management routes
    await request(app).get('/api/documents/shared-with-me').expect(401);
    await request(app).get('/api/documents/my-shares').expect(401);
    await request(app).get(`/api/documents/${doc.id}/view`).expect(401);
    await request(app).get(`/api/documents/${doc.id}/download`).expect(401);

    // 15. Revoked sharing history remains available to owner
    const historyRes = await userA.agent.get('/api/documents/my-shares').expect(200);
    assert.equal(historyRes.body.shares.length, 1);
    assert.equal(historyRes.body.shares[0].status, SHARE_STATUSES.REVOKED);
    assert.equal(historyRes.body.shares[0].sharedWith.email, 'bob9@trustvault.test');
    assert.ok(historyRes.body.shares[0].revokedAt);
  });

  it('16-17. Records chained audit logs and detects tampering via admin verification endpoint & script helper', async () => {
    const adminCtx = await registerUser(app, {
      fullName: 'Security Admin',
      email: 'admin@trustvault.test',
      password: 'Password123',
    });
    // Promote via server-side DB policy (never via API payload)
    await User.updateOne({ _id: adminCtx.user.id }, { $set: { role: 'admin' } });

    const userA = await registerUser(app, {
      fullName: 'Owner Alice',
      email: 'owner16@trustvault.test',
      password: 'Password123',
    });
    const userB = await registerUser(app, {
      fullName: 'Recipient Bob',
      email: 'bob16@trustvault.test',
      password: 'Password123',
    });

    const doc = await uploadSamplePdf(userA, 'audit-chain.pdf');

    const shareRes = await userA.agent
      .post(`/api/documents/${doc.id}/share`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ email: 'bob16@trustvault.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
      .expect(201);

    const shareId = shareRes.body.share.id;

    await userB.agent.get(`/api/documents/${doc.id}/view`).expect(200);

    await userA.agent
      .patch(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({ permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
      .expect(200);

    await userB.agent.get(`/api/documents/${doc.id}/download`).expect(200);

    await userA.agent
      .delete(`/api/documents/${doc.id}/share/${shareId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .expect(200);

    // 16. Verify all Phase 3 audit actions exist and form a valid hash chain
    const docLogs = await AuditLog.find({ documentId: doc.id }).sort({ sequence: 1 }).lean();
    const docActions = docLogs.map((l) => l.action);
    assert.deepEqual(docActions, [
      AUDIT_ACTIONS.DOCUMENT_UPLOAD,
      AUDIT_ACTIONS.DOCUMENT_SHARE,
      AUDIT_ACTIONS.DOCUMENT_VIEW,
      AUDIT_ACTIONS.DOCUMENT_PERMISSION_CHANGE,
      AUDIT_ACTIONS.DOCUMENT_DOWNLOAD,
      AUDIT_ACTIONS.DOCUMENT_ACCESS_REVOKED,
    ]);

    for (const log of docLogs) {
      assert.ok(log.previousHash);
      assert.ok(log.entryHash);
      assert.equal(log.entryHash.length, 64);
    }

    // Ordinary users cannot access /api/audit/verify
    await userA.agent.get('/api/audit/verify').expect(403);
    await userB.agent.get('/api/audit/verify').expect(403);

    // Admin verifies intact chain
    const verifyOk = await adminCtx.agent.get('/api/audit/verify').expect(200);
    assert.equal(verifyOk.body.valid, true);
    assert.equal(verifyOk.body.failures.length, 0);

    // 17. Simulate DB tampering of an audit record and verify detection
    const targetLog = docLogs[2]; // DOCUMENT_VIEW entry
    await AuditLog.collection.updateOne(
      { _id: targetLog._id },
      { $set: { 'metadata.originalName': 'tampered-name.pdf' } }
    );

    const verifyAfterTamper = await verifyAuditChain();
    assert.equal(verifyAfterTamper.valid, false);
    assert.ok(verifyAfterTamper.failures.length >= 1);
    assert.equal(verifyAfterTamper.failures[0].sequence, targetLog.sequence);

    const adminTamperRes = await adminCtx.agent.get('/api/audit/verify').expect(409);
    assert.equal(adminTamperRes.body.valid, false);
  });
});
