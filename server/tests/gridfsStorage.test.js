const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.SESSION_SECRET =
  process.env.SESSION_SECRET || 'test-session-secret-with-more-than-32-chars';
process.env.AUDIT_HMAC_SECRET =
  process.env.AUDIT_HMAC_SECRET || 'test-audit-hmac-secret-with-more-than-32-chars';
process.env.NODE_ENV = 'test';

const { createApp } = require('../app');
const User = require('../models/User');
const { Document } = require('../models/Document');
const { AuditLog, AUDIT_ACTIONS } = require('../models/AuditLog');

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\nxref\n0 3\n0000000000 65535 f \ntrailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n120\n%%EOF\n'
);

async function registerUser(app, { fullName, email, password }) {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/auth/csrf').expect(200);
  const res = await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', csrfRes.body.csrfToken)
    .send({ fullName, email, password, confirmPassword: password })
    .expect(201);

  return { agent, csrfToken: res.body.csrfToken, user: res.body.user };
}

async function loginUser(app, { email, password }) {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/auth/csrf').expect(200);
  const res = await agent
    .post('/api/auth/login')
    .set('X-CSRF-Token', csrfRes.body.csrfToken)
    .send({ email, password })
    .expect(200);

  return { agent, csrfToken: res.body.csrfToken, user: res.body.user };
}

describe('TrustVault MongoDB GridFS Permanent Storage & Restart Persistence', () => {
  let mongod;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri(), { dbName: 'trustvault' });
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Document.deleteMany({}),
      AuditLog.deleteMany({}),
      mongoose.connection.db.collection('sessions').deleteMany({}),
      mongoose.connection.db.collection('fs.files').deleteMany({}).catch(() => null),
      mongoose.connection.db.collection('fs.chunks').deleteMany({}).catch(() => null),
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  it('stores file in GridFS, survives logout & app restart, previews/downloads accurately, and deletes cleanly', async () => {
    const appInstance1 = createApp({
      mongoClient: mongoose.connection.getClient(),
      mongooseConnection: mongoose.connection,
      sessionSecret: process.env.SESSION_SECRET,
      isProduction: false,
      clientOrigin: 'http://localhost:5173',
    });

    const owner = await registerUser(appInstance1, {
      fullName: 'GridFS Owner',
      email: 'gridfs-owner@trustvault.test',
      password: 'Password123',
    });

    // 1. Upload PDF -> stored inside MongoDB GridFS (fs.files + fs.chunks)
    const uploadRes = await owner.agent
      .post('/api/documents/upload')
      .set('X-CSRF-Token', owner.csrfToken)
      .attach('file', SAMPLE_PDF, {
        filename: 'persistent-report.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    const docId = uploadRes.body.document.id;
    const expectedSha256 = crypto.createHash('sha256').update(SAMPLE_PDF).digest('hex');
    assert.equal(uploadRes.body.document.checksum, expectedSha256);

    const dbDoc = await Document.findById(docId).select('+storageKey +storageProvider +gridfsFileId');
    assert.equal(dbDoc.storageProvider, 'gridfs');
    assert.ok(dbDoc.gridfsFileId);

    const fsFilesCount = await mongoose.connection.db
      .collection('fs.files')
      .countDocuments({ filename: dbDoc.storageKey });
    const fsChunksCount = await mongoose.connection.db
      .collection('fs.chunks')
      .countDocuments({ files_id: dbDoc.gridfsFileId });
    assert.equal(fsFilesCount, 1);
    assert.equal(fsChunksCount, 1);

    // 2. Owner logs out -> document & GridFS binary MUST NOT be deleted
    await owner.agent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', owner.csrfToken)
      .send({})
      .expect(200);

    assert.equal(await Document.countDocuments({ _id: docId }), 1);
    assert.equal(
      await mongoose.connection.db.collection('fs.files').countDocuments({ filename: dbDoc.storageKey }),
      1
    );

    // 3. Simulate backend restart with fresh Express app instance & re-login
    const appInstance2 = createApp({
      mongoClient: mongoose.connection.getClient(),
      mongooseConnection: mongoose.connection,
      sessionSecret: process.env.SESSION_SECRET,
      isProduction: false,
      clientOrigin: 'http://localhost:5173',
    });

    const relogin = await loginUser(appInstance2, {
      email: 'gridfs-owner@trustvault.test',
      password: 'Password123',
    });

    const listRes = await relogin.agent.get('/api/documents').expect(200);
    assert.equal(listRes.body.documents.length, 1);
    assert.equal(listRes.body.storage.provider, 'gridfs');
    assert.equal(listRes.body.storage.isCloud, true);

    // 4. Preview & Download after restart stream exact verified bytes from GridFS
    const previewRes = await relogin.agent
      .get(`/api/documents/${docId}/view`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);

    assert.equal(previewRes.headers['content-type'], 'application/pdf');
    assert.equal(previewRes.headers['x-content-type-options'], 'nosniff');
    assert.match(previewRes.headers['content-disposition'], /^inline;/);
    assert.equal(
      crypto.createHash('sha256').update(previewRes.body).digest('hex'),
      expectedSha256
    );

    const downloadRes = await relogin.agent
      .get(`/api/documents/${docId}/download`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    assert.equal(
      crypto.createHash('sha256').update(downloadRes.body).digest('hex'),
      expectedSha256
    );

    // 5. Explicit permanent delete removes BOTH metadata AND GridFS files + chunks, keeping audit log
    await relogin.agent
      .delete(`/api/documents/${docId}`)
      .set('X-CSRF-Token', relogin.csrfToken)
      .expect(200);

    assert.equal(await Document.findById(docId), null);
    assert.equal(
      await mongoose.connection.db.collection('fs.files').countDocuments({ filename: dbDoc.storageKey }),
      0
    );
    assert.equal(
      await mongoose.connection.db.collection('fs.chunks').countDocuments({ files_id: dbDoc.gridfsFileId }),
      0
    );

    const deleteAudit = await AuditLog.findOne({
      documentId: docId,
      action: AUDIT_ACTIONS.DOCUMENT_DELETE,
    }).lean();
    assert.ok(deleteAudit);
  });
});
