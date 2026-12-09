const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('path');
const fs = require('fs/promises');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-phase2-session-secret-that-is-long-123456';

const { createApp } = require('../app');
const { createStorageService } = require('../services/storageService');
const User = require('../models/User');
const { Document } = require('../models/Document');
const { AuditLog, AUDIT_ACTIONS } = require('../models/AuditLog');

const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n');
const SAMPLE_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

async function registerTestUser(app, { fullName, email, password }) {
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

describe('TrustVault Phase 2 Secure Document Management API', () => {
  let mongod;
  let tempStorageDir;
  let storageService;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri, { dbName: 'trustvault' });

    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'trustvault-test-storage-'));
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

  it('1-5. User A can upload, list, preview, download, and delete their own PDF document', async () => {
    const userA = await registerTestUser(app, {
      fullName: 'User Alpha',
      email: 'usera@trustvault.test',
      password: 'Password123',
    });

    // 1. Upload allowed PDF
    const uploadRes = await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .field('description', 'Quarterly Report')
      .attach('file', SAMPLE_PDF, {
        filename: '../../Quarterly Report.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    const doc = uploadRes.body.document;
    assert.ok(doc.id);
    assert.equal(doc.originalName, 'Quarterly Report.pdf');
    assert.equal(doc.mimeType, 'application/pdf');
    assert.equal(doc.fileSize, SAMPLE_PDF.length);
    assert.match(doc.checksum, /^[a-f0-9]{64}$/);
    assert.equal(doc.storageKey, undefined);

    // Verify stored privately with random key (not original filename)
    const dbDoc = await Document.findById(doc.id).select('+storageKey');
    assert.ok(dbDoc.storageKey);
    assert.equal(dbDoc.storageKey.includes('Quarterly'), false);
    assert.equal(await storageService.headObject(dbDoc.storageKey), true);

    // 2. List documents
    const listRes = await userA.agent.get('/api/documents?page=1&limit=10').expect(200);
    assert.equal(listRes.body.documents.length, 1);
    assert.equal(listRes.body.documents[0].id, doc.id);
    assert.equal(listRes.body.documents[0].storageKey, undefined);
    assert.equal(listRes.body.pagination.total, 1);

    // 3. Preview document
    const viewRes = await userA.agent
      .get(`/api/documents/${doc.id}/view`)
      .expect(200);
    assert.equal(viewRes.headers['content-type'], 'application/pdf');
    assert.match(viewRes.headers['content-disposition'], /^inline;/);
    assert.equal(viewRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(Buffer.compare(viewRes.body, SAMPLE_PDF), 0);

    // 4. Download document
    const downloadRes = await userA.agent
      .get(`/api/documents/${doc.id}/download`)
      .expect(200);
    assert.match(downloadRes.headers['content-disposition'], /^attachment;/);
    assert.equal(downloadRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(Buffer.compare(downloadRes.body, SAMPLE_PDF), 0);

    // 5. Delete own document
    await userA.agent
      .delete(`/api/documents/${doc.id}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .expect(200);

    assert.equal(await Document.findById(doc.id), null);
    assert.equal(await storageService.headObject(dbDoc.storageKey), false);
  });

  it('6-9. User B cannot list, preview, download, or delete User A documents (IDOR protection)', async () => {
    const userA = await registerTestUser(app, {
      fullName: 'Owner A',
      email: 'ownera@trustvault.test',
      password: 'Password123',
    });

    const userB = await registerTestUser(app, {
      fullName: 'Intruder B',
      email: 'userb@trustvault.test',
      password: 'Password123',
    });

    const uploadRes = await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', SAMPLE_PNG, {
        filename: 'secret-diagram.png',
        contentType: 'image/png',
      })
      .expect(201);

    const docId = uploadRes.body.document.id;

    // 6. User B list does not include User A's document
    const listB = await userB.agent.get('/api/documents').expect(200);
    assert.equal(listB.body.documents.length, 0);

    // 7. User B cannot preview User A's document
    await userB.agent.get(`/api/documents/${docId}/view`).expect(404);

    // 8. User B cannot download User A's document
    await userB.agent.get(`/api/documents/${docId}/download`).expect(404);

    // 9. User B cannot delete User A's document
    await userB.agent
      .delete(`/api/documents/${docId}`)
      .set('X-CSRF-Token', userB.csrfToken)
      .expect(404);

    // Verify invalid ObjectId returns 400
    await userB.agent.get('/api/documents/not-a-valid-id/view').expect(400);

    // Verify User A's document still exists intact
    const listA = await userA.agent.get('/api/documents').expect(200);
    assert.equal(listA.body.documents.length, 1);
  });

  it('10. Unauthenticated users cannot access any document APIs', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();

    await request(app).get('/api/documents').expect(401);
    await request(app).post('/api/documents/upload').expect(401);
    await request(app).get(`/api/documents/${fakeId}/view`).expect(401);
    await request(app).get(`/api/documents/${fakeId}/download`).expect(401);
    await request(app).delete(`/api/documents/${fakeId}`).expect(401);
  });

  it('11-12. Rejects unsupported file formats, disguised extensions, empty files, and >10 MB files', async () => {
    const userA = await registerTestUser(app, {
      fullName: 'Validator User',
      email: 'validator@trustvault.test',
      password: 'Password123',
    });

    // Unsupported extension (.html)
    await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'evil.html',
        contentType: 'text/html',
      })
      .expect(400);

    // Disguised HTML pretending to be .pdf (magic-byte check blocks it)
    await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);

    // Extension mismatch (PNG bytes named .pdf)
    await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', SAMPLE_PNG, {
        filename: 'mismatch.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);

    // Empty 0-byte file
    await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', Buffer.alloc(0), {
        filename: 'empty.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);

    // > 10 MB file rejected
    const oversizedBuffer = Buffer.concat([
      SAMPLE_PDF,
      Buffer.alloc(10 * 1024 * 1024 + 1024, 0x41),
    ]);
    const bigRes = await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', oversizedBuffer, {
        filename: 'too-big.pdf',
        contentType: 'application/pdf',
      })
      .expect(413);

    assert.match(bigRes.body.error, /10 MB/i);
  });

  it('13. Records audit events for upload, view, download, and delete without secrets/contents', async () => {
    const userA = await registerTestUser(app, {
      fullName: 'Audit Tester',
      email: 'audit@trustvault.test',
      password: 'Password123',
    });

    const uploadRes = await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', SAMPLE_PDF, {
        filename: 'audited.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    const docId = uploadRes.body.document.id;

    await userA.agent.get(`/api/documents/${docId}/view`).expect(200);
    await userA.agent.get(`/api/documents/${docId}/download`).expect(200);
    await userA.agent
      .delete(`/api/documents/${docId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .expect(200);

    const logs = await AuditLog.find({ documentId: docId }).sort({ timestamp: 1 }).lean();
    const actions = logs.map((l) => l.action);

    assert.deepEqual(actions, [
      AUDIT_ACTIONS.DOCUMENT_UPLOAD,
      AUDIT_ACTIONS.DOCUMENT_VIEW,
      AUDIT_ACTIONS.DOCUMENT_DOWNLOAD,
      AUDIT_ACTIONS.DOCUMENT_DELETE,
    ]);

    for (const entry of logs) {
      assert.equal(entry.actor.email, 'audit@trustvault.test');
      assert.equal(entry.documentId.toString(), docId);
      assert.equal(JSON.stringify(entry).includes('storageKey'), false);
      assert.equal(JSON.stringify(entry).includes('%PDF-1.4'), false);
    }
  });

  it('14. Handles storage and audit failures safely without fake success or orphan state', async () => {
    let failPut = true;
    let failDelete = false;

    const flakyStorage = {
      provider: 'local',
      isCloud: false,
      async putObject(args) {
        if (failPut) throw new Error('Simulated storage write failure');
        return storageService.putObject(args);
      },
      async headObject(key) {
        return storageService.headObject(key);
      },
      async getObjectStream(key) {
        return storageService.getObjectStream(key);
      },
      async deleteObject(key) {
        if (failDelete) throw new Error('Simulated storage delete failure');
        return storageService.deleteObject(key);
      },
    };

    const flakyApp = createApp({
      mongoClient: mongoose.connection.getClient(),
      sessionSecret: process.env.SESSION_SECRET,
      isProduction: false,
      clientOrigin: 'http://localhost:5173',
      storageService: flakyStorage,
    });

    const userA = await registerTestUser(flakyApp, {
      fullName: 'Resilience User',
      email: 'resilience@trustvault.test',
      password: 'Password123',
    });

    // Storage write failure aborts upload cleanly
    await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', SAMPLE_PDF, {
        filename: 'fail-write.pdf',
        contentType: 'application/pdf',
      })
      .expect(502);

    assert.equal(await Document.countDocuments({}), 0);
    assert.equal(await AuditLog.countDocuments({ action: AUDIT_ACTIONS.DOCUMENT_UPLOAD }), 0);

    // Allow upload to succeed, then simulate storage delete failure
    failPut = false;
    const okRes = await userA.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', userA.csrfToken)
      .attach('file', SAMPLE_PDF, {
        filename: 'fail-delete.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    const docId = okRes.body.document.id;
    failDelete = true;

    await userA.agent
      .delete(`/api/documents/${docId}`)
      .set('X-CSRF-Token', userA.csrfToken)
      .expect(502);

    // Metadata must still exist and no DOCUMENT_DELETE audit should exist
    assert.ok(await Document.findById(docId));
    assert.equal(await AuditLog.countDocuments({ action: AUDIT_ACTIONS.DOCUMENT_DELETE }), 0);

    // Restore delete capability and verify audit-failure rollback on upload
    failDelete = false;
    const origCreate = AuditLog.create;
    AuditLog.create = async (doc) => {
      if (doc.action === AUDIT_ACTIONS.DOCUMENT_UPLOAD) {
        throw new Error('Simulated audit store outage');
      }
      return origCreate.call(AuditLog, doc);
    };

    try {
      await userA.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', userA.csrfToken)
        .attach('file', SAMPLE_PDF, {
          filename: 'audit-rollback.pdf',
          contentType: 'application/pdf',
        })
        .expect(500);

      // Only the earlier fail-delete.pdf should exist; rolled-back doc must not remain
      const remaining = await Document.find({});
      assert.equal(remaining.length, 1);
      assert.equal(remaining[0]._id.toString(), docId);
    } finally {
      AuditLog.create = origCreate;
    }
  });
});
