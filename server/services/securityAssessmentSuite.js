const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const mongoose = require('mongoose');
const request = require('supertest');

const { createApp } = require('../app');
const { createStorageService } = require('./storageService');
const User = require('../models/User');
const { Document } = require('../models/Document');
const { DocumentShare, SHARE_PERMISSIONS } = require('../models/DocumentShare');
const { AuditLog, AUDIT_ACTIONS } = require('../models/AuditLog');
const { AuditCheckpoint } = require('../models/AuditCheckpoint');
const { recordAuditEvent, verifyAuditChain } = require('../utils/auditLogger');

const {
  TEST_CATALOG,
  summarizeTests,
} = require('./securityTestCatalog');

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n'
);
const FAKE_EXE_AS_PDF = Buffer.from('MZ\x90\x00ThisIsExecutableNotPdf');

async function registerSandboxUser(app, { fullName, email, password, role }) {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/auth/csrf').expect(200);
  const payload = {
    fullName,
    email,
    password,
    confirmPassword: password,
  };
  if (role) payload.role = role;

  const regRes = await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', csrfRes.body.csrfToken)
    .send(payload)
    .expect(201);

  return {
    agent,
    user: regRes.body.user,
    csrfToken: regRes.body.csrfToken,
    setCookie: regRes.headers['set-cookie'] || [],
  };
}

async function uploadSandboxPdf(userCtx, filename = 'sandbox-secret.pdf') {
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

async function resetSandboxDatabase() {
  await Promise.all([
    User.deleteMany({}),
    Document.deleteMany({}),
    DocumentShare.deleteMany({}),
    AuditLog.deleteMany({}),
    AuditCheckpoint.deleteMany({}),
  ]);
  if (mongoose.connection.db) {
    await mongoose.connection.db.collection('sessions').deleteMany({}).catch(() => null);
  }
}

async function executeCase(spec, fn) {
  const t0 = performance.now();
  try {
    const evidence = await fn();
    return {
      ...spec,
      status: 'PASS',
      executionTimeMs: Math.round(performance.now() - t0),
      evidence: evidence || 'All assertions passed.',
      errorDetails: null,
    };
  } catch (err) {
    return {
      ...spec,
      status: 'FAIL',
      executionTimeMs: Math.round(performance.now() - t0),
      evidence: null,
      errorDetails: err?.message || String(err),
    };
  }
}

async function runIsolatedSecurityAssessment({ tempStorageDir }) {
  const startedAt = new Date();
  const storageService = createStorageService({
    forceLocal: true,
    localBaseDir: tempStorageDir,
  });

  const app = createApp({
    mongoClient: mongoose.connection.getClient(),
    sessionSecret: process.env.SESSION_SECRET,
    isProduction: false,
    clientOrigin: 'http://localhost:5173',
    storageService,
  });

  const findSpec = (id) => TEST_CATALOG.find((item) => item.requirementId === id);
  const results = [];

  // G1-01
  results.push(
    await executeCase(findSpec('G1-01'), async () => {
      await resetSandboxDatabase();
      const fakeId = new mongoose.Types.ObjectId().toString();
      await request(app).get('/api/documents').expect(401);
      await request(app).get(`/api/documents/${fakeId}/view`).expect(401);
      await request(app).get(`/api/documents/${fakeId}/download`).expect(401);
      await request(app).get('/api/documents/shared-with-me').expect(401);
      await request(app).get('/api/documents/my-shares').expect(401);
      await request(app).get('/api/audit-logs').expect(401);
      await request(app).get('/api/audit-logs/summary').expect(401);
      return 'Verified HTTP 401 on 7 unauthenticated document and audit routes.';
    })
  );

  // G1-02
  results.push(
    await executeCase(findSpec('G1-02'), async () => {
      await resetSandboxDatabase();
      const userA = await registerSandboxUser(app, {
        fullName: 'Alice Owner',
        email: 'alice.g1@sandbox.test',
        password: 'Password123',
      });
      const userB = await registerSandboxUser(app, {
        fullName: 'Bob Intruder',
        email: 'bob.g1@sandbox.test',
        password: 'Password123',
      });
      const docA = await uploadSandboxPdf(userA, 'alice-private.pdf');

      const listB = await userB.agent.get('/api/documents').expect(200);
      assert.equal(listB.body.documents.length, 0);
      await userB.agent.get(`/api/documents/${docA.id}/view`).expect(404);
      await userB.agent.get(`/api/documents/${docA.id}/download`).expect(404);
      await userB.agent
        .delete(`/api/documents/${docA.id}`)
        .set('X-CSRF-Token', userB.csrfToken)
        .expect(404);

      const stillThere = await Document.findById(docA.id).lean();
      assert.ok(stillThere, 'User A document remained untouched');
      return 'Cross-user list empty (0), preview/download/delete blocked (404).';
    })
  );

  // G1-03
  results.push(
    await executeCase(findSpec('G1-03'), async () => {
      await resetSandboxDatabase();
      const user = await registerSandboxUser(app, {
        fullName: 'Probe User',
        email: 'probe.g1@sandbox.test',
        password: 'Password123',
      });
      const guessedId = new mongoose.Types.ObjectId().toString();
      await user.agent.get(`/api/documents/${guessedId}/view`).expect(404);
      await user.agent.get(`/api/documents/${guessedId}/download`).expect(404);
      await user.agent.get('/api/documents/not-a-valid-id/view').expect(400);
      await user.agent.get(`/api/audit-logs/${guessedId}`).expect(404);
      await user.agent.get('/api/audit-logs/invalid-id').expect(400);
      return 'Guessed ObjectIds returned 404 and malformed IDs returned 400.';
    })
  );

  // G2-01
  results.push(
    await executeCase(findSpec('G2-01'), async () => {
      await resetSandboxDatabase();
      const owner = await registerSandboxUser(app, {
        fullName: 'Alice Owner',
        email: 'alice.g2@sandbox.test',
        password: 'Password123',
      });
      const recipient = await registerSandboxUser(app, {
        fullName: 'Bob Recipient',
        email: 'bob.g2@sandbox.test',
        password: 'Password123',
      });
      const doc = await uploadSandboxPdf(owner, 'revocable.pdf');
      const shareRes = await owner.agent
        .post(`/api/documents/${doc.id}/share`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ email: 'bob.g2@sandbox.test', permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
        .expect(201);
      const shareId = shareRes.body.share.id;
      assert.equal(shareRes.body.share.storageKey, undefined);

      await recipient.agent.get(`/api/documents/${doc.id}/view`).expect(200);
      await recipient.agent.get(`/api/documents/${doc.id}/download`).expect(200);

      await owner.agent
        .delete(`/api/documents/${doc.id}/share/${shareId}`)
        .set('X-CSRF-Token', owner.csrfToken)
        .expect(200);

      const sharedListAfter = await recipient.agent.get('/api/documents/shared-with-me').expect(200);
      assert.equal(sharedListAfter.body.shares.length, 0);
      await recipient.agent.get(`/api/documents/${doc.id}/view`).expect(404);
      await recipient.agent.get(`/api/documents/${doc.id}/download`).expect(404);
      return 'Active access (200) immediately converted to blocked (404 / 0 shares) on revocation.';
    })
  );

  // G3-01
  results.push(
    await executeCase(findSpec('G3-01'), async () => {
      await resetSandboxDatabase();
      const owner = await registerSandboxUser(app, {
        fullName: 'Alice Owner',
        email: 'alice.g3@sandbox.test',
        password: 'Password123',
      });
      const viewer = await registerSandboxUser(app, {
        fullName: 'Bob Viewer',
        email: 'bob.g3@sandbox.test',
        password: 'Password123',
      });
      const doc = await uploadSandboxPdf(owner, 'view-only-policy.pdf');
      const shareRes = await owner.agent
        .post(`/api/documents/${doc.id}/share`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ email: 'bob.g3@sandbox.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
        .expect(201);

      const viewRes = await viewer.agent.get(`/api/documents/${doc.id}/view`).expect(200);
      assert.equal(viewRes.headers['x-content-type-options'], 'nosniff');
      await viewer.agent.get(`/api/documents/${doc.id}/download`).expect(403);

      await owner.agent
        .patch(`/api/documents/${doc.id}/share/${shareRes.body.share.id}`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
        .expect(200);

      await viewer.agent.get(`/api/documents/${doc.id}/download`).expect(200);
      return 'VIEW_ONLY allowed view (200) & denied download (403); upgrade enabled download (200).';
    })
  );

  // G4-01
  results.push(
    await executeCase(findSpec('G4-01'), async () => {
      await resetSandboxDatabase();
      const owner = await registerSandboxUser(app, {
        fullName: 'Alice Owner',
        email: 'alice.g4@sandbox.test',
        password: 'Password123',
      });
      const escalatedAttempt = await registerSandboxUser(app, {
        fullName: 'Bob Escalator',
        email: 'bob.g4@sandbox.test',
        password: 'Password123',
        role: 'admin',
      });
      assert.equal(
        escalatedAttempt.user.role,
        'user',
        'Client-supplied role=admin must be ignored on signup'
      );
      const thirdUser = await registerSandboxUser(app, {
        fullName: 'Charlie',
        email: 'charlie.g4@sandbox.test',
        password: 'Password123',
      });

      const doc = await uploadSandboxPdf(owner, 'owner-controls.pdf');
      const shareRes = await owner.agent
        .post(`/api/documents/${doc.id}/share`)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ email: 'bob.g4@sandbox.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
        .expect(201);
      const shareId = shareRes.body.share.id;

      await escalatedAttempt.agent
        .post(`/api/documents/${doc.id}/share`)
        .set('X-CSRF-Token', escalatedAttempt.csrfToken)
        .send({ email: 'charlie.g4@sandbox.test', permission: SHARE_PERMISSIONS.VIEW_ONLY })
        .expect(403);
      assert.ok(thirdUser.user.id);

      await escalatedAttempt.agent
        .patch(`/api/documents/${doc.id}/share/${shareId}`)
        .set('X-CSRF-Token', escalatedAttempt.csrfToken)
        .send({ permission: SHARE_PERMISSIONS.VIEW_AND_DOWNLOAD })
        .expect(403);

      await escalatedAttempt.agent
        .delete(`/api/documents/${doc.id}/share/${shareId}`)
        .set('X-CSRF-Token', escalatedAttempt.csrfToken)
        .expect(403);

      await escalatedAttempt.agent
        .delete(`/api/documents/${doc.id}`)
        .set('X-CSRF-Token', escalatedAttempt.csrfToken)
        .expect(404);

      return 'Recipient share/patch/revoke returned 403, delete returned 404, signup role=admin stayed user.';
    })
  );

  // G4-02
  results.push(
    await executeCase(findSpec('G4-02'), async () => {
      await resetSandboxDatabase();
      const user = await registerSandboxUser(app, {
        fullName: 'Ordinary User',
        email: 'user.g4@sandbox.test',
        password: 'Password123',
      });
      const admin = await registerSandboxUser(app, {
        fullName: 'Server Admin',
        email: 'admin.g4@sandbox.test',
        password: 'Password123',
      });
      await User.updateOne({ _id: admin.user.id }, { $set: { role: 'admin' } });

      await user.agent.get('/api/audit-logs/verify').expect(403);
      await user.agent.get('/api/audit/verify').expect(403);
      const ok = await admin.agent.get('/api/audit-logs/verify').expect(200);
      assert.equal(ok.body.valid, true);
      return 'Ordinary user rejected (403); server-promoted admin verified chain (200).';
    })
  );

  // G5-01
  results.push(
    await executeCase(findSpec('G5-01'), async () => {
      await resetSandboxDatabase();
      const actor = await registerSandboxUser(app, {
        fullName: 'Chain Tester',
        email: 'chain.g5@sandbox.test',
        password: 'Password123',
      });

      await Promise.all(
        Array.from({ length: 8 }, (_, idx) =>
          recordAuditEvent({
            actor: { userId: actor.user.id, email: actor.user.email, role: 'user' },
            action: AUDIT_ACTIONS.DOCUMENT_VIEW,
            metadata: { originalName: `batch-${idx}.pdf` },
          })
        )
      );

      const dupId = 'g5-unique-id-123';
      await recordAuditEvent({
        eventId: dupId,
        actor: { userId: actor.user.id, email: actor.user.email, role: 'user' },
        action: AUDIT_ACTIONS.DOCUMENT_VIEW,
      });

      let dupRejected = false;
      try {
        await recordAuditEvent({
          eventId: dupId,
          actor: { userId: actor.user.id, email: actor.user.email, role: 'user' },
          action: AUDIT_ACTIONS.DOCUMENT_VIEW,
        });
      } catch (e) {
        dupRejected = e.code === 'DUPLICATE_AUDIT_EVENT';
      }
      assert.equal(dupRejected, true);

      const ordered = await AuditLog.find({ sequence: { $ne: null } }).sort({ sequence: 1 }).lean();
      assert.equal(ordered.length, 10);
      ordered.forEach((entry, i) => assert.equal(entry.sequence, i + 1));

      const verifyRes = await verifyAuditChain();
      assert.equal(verifyRes.valid, true);
      return `10 sequential chained entries verified intact; duplicate eventId rejected.`;
    })
  );

  // G5-02
  results.push(
    await executeCase(findSpec('G5-02'), async () => {
      await resetSandboxDatabase();
      const admin = await registerSandboxUser(app, {
        fullName: 'Audit Admin',
        email: 'admin.g5@sandbox.test',
        password: 'Password123',
      });
      await User.updateOne({ _id: admin.user.id }, { $set: { role: 'admin' } });
      const owner = await registerSandboxUser(app, {
        fullName: 'Owner',
        email: 'owner.g5@sandbox.test',
        password: 'Password123',
      });
      await uploadSandboxPdf(owner, 'tamper-target.pdf');
      await uploadSandboxPdf(owner, 'tamper-tail.pdf');

      // 1. Out-of-order / reordered check (modify sequence order)
      const tail = await AuditLog.findOne({ sequence: 4 }).lean();
      await AuditLog.collection.deleteOne({ _id: tail._id });
      const truncCheck = await admin.agent.get('/api/audit-logs/verify').expect(409);
      assert.equal(truncCheck.body.valid, false);
      assert.ok(truncCheck.body.missingCount >= 1);

      await AuditLog.collection.insertOne(tail);
      await admin.agent.get('/api/audit-logs/verify').expect(200);

      // 2. Middle deletion
      await AuditLog.collection.deleteOne({ sequence: 3 });
      const gapCheck = await verifyAuditChain();
      assert.equal(gapCheck.valid, false);
      assert.ok(gapCheck.failures.some((f) => f.sequence === 3));

      // 3. Field tampering
      await AuditLog.collection.updateOne(
        { sequence: 2 },
        { $set: { 'metadata.originalName': 'tampered.pdf' } }
      );
      const modCheck = await admin.agent.get('/api/audit-logs/verify').expect(409);
      assert.equal(modCheck.body.valid, false);
      assert.ok(modCheck.body.failures.some((f) => f.sequence === 2));

      return 'Detected tail truncation (checkpoint), middle gap, and record modification (409).';
    })
  );

  // SEC-01
  results.push(
    await executeCase(findSpec('SEC-01'), async () => {
      await resetSandboxDatabase();
      const userCtx = await registerSandboxUser(app, {
        fullName: 'Auth User',
        email: 'auth.sec@sandbox.test',
        password: 'StrongPassword123',
      });
      const dbUser = await User.findById(userCtx.user.id).select('+passwordHash').lean();
      assert.ok(dbUser.passwordHash.startsWith('$2'));
      assert.notEqual(dbUser.passwordHash, 'StrongPassword123');
      assert.equal(userCtx.user.passwordHash, undefined);

      const badAgent = request.agent(app);
      const csrf = await badAgent.get('/api/auth/csrf').expect(200);
      await badAgent
        .post('/api/auth/login')
        .set('X-CSRF-Token', csrf.body.csrfToken)
        .send({ email: 'auth.sec@sandbox.test', password: 'WrongPassword99' })
        .expect(401);

      const failLog = await AuditLog.findOne({ action: AUDIT_ACTIONS.AUTH_LOGIN_FAILURE }).lean();
      assert.ok(failLog);
      return 'bcrypt ($2*) stored cleanly; wrong password rejected (401) and audited.';
    })
  );

  // SEC-02
  results.push(
    await executeCase(findSpec('SEC-02'), async () => {
      await resetSandboxDatabase();
      const userCtx = await registerSandboxUser(app, {
        fullName: 'Session User',
        email: 'sess.sec@sandbox.test',
        password: 'StrongPassword123',
      });
      const cookieHeader = userCtx.setCookie.join('; ');
      assert.ok(cookieHeader.includes('HttpOnly'));
      assert.ok(cookieHeader.includes('SameSite=Lax'));

      const loginAgent = request.agent(app);
      const preCsrf = await loginAgent.get('/api/auth/csrf').expect(200);
      const preCookie = preCsrf.headers['set-cookie']?.[0]?.split(';')[0];

      const loginRes = await loginAgent
        .post('/api/auth/login')
        .set('X-CSRF-Token', preCsrf.body.csrfToken)
        .send({ email: 'sess.sec@sandbox.test', password: 'StrongPassword123' })
        .expect(200);
      const postCookie = loginRes.headers['set-cookie']?.[0]?.split(';')[0];
      assert.notEqual(postCookie, preCookie, 'Session cookie must regenerate on login');

      await loginAgent.get('/api/auth/me').expect(200);
      await loginAgent
        .post('/api/auth/logout')
        .set('X-CSRF-Token', loginRes.body.csrfToken)
        .send({})
        .expect(200);
      await loginAgent.get('/api/auth/me').expect(401);
      return 'HttpOnly + SameSite=Lax verified, session regenerated on login, revoked on logout.';
    })
  );

  // SEC-03
  results.push(
    await executeCase(findSpec('SEC-03'), async () => {
      await resetSandboxDatabase();
      const agent = request.agent(app);
      const c1 = await agent.get('/api/auth/csrf').expect(200);
      const c2 = await agent.get('/api/auth/csrf').expect(200);
      assert.equal(c1.body.csrfToken, c2.body.csrfToken);

      await agent
        .post('/api/auth/register')
        .send({
          fullName: 'No CSRF',
          email: 'nocsrf@sandbox.test',
          password: 'Password123',
          confirmPassword: 'Password123',
        })
        .expect(403);

      await agent
        .post('/api/auth/register')
        .set('X-CSRF-Token', 'invalid-token-value')
        .send({
          fullName: 'Bad CSRF',
          email: 'badcsrf@sandbox.test',
          password: 'Password123',
          confirmPassword: 'Password123',
        })
        .expect(403);
      return 'Missing/invalid X-CSRF-Token rejected (403); GET /api/auth/csrf reused token.';
    })
  );

  // SEC-04
  results.push(
    await executeCase(findSpec('SEC-04'), async () => {
      const probeRes = await request(app).get('/api/health').expect(200);
      assert.ok(probeRes.headers['ratelimit-limit'], 'RateLimit-Limit header must be present');

      // Temporarily toggle NODE_ENV to development to trigger real authLimiter cap (25/window)
      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      let hit429 = false;
      try {
        const rateAgent = request.agent(app);
        const csrf = await rateAgent.get('/api/auth/csrf').expect(200);
        for (let i = 0; i < 28; i += 1) {
          const res = await rateAgent
            .post('/api/auth/login')
            .set('X-CSRF-Token', csrf.body.csrfToken)
            .send({ email: 'nonexistent.ratelimit@sandbox.test', password: 'Password123' });
          if (res.status === 429) {
            hit429 = true;
            break;
          }
        }
      } finally {
        process.env.NODE_ENV = prevEnv;
      }
      assert.equal(hit429, true, 'authLimiter must block excessive login attempts with HTTP 429');
      return 'RateLimit headers verified and authLimiter returned HTTP 429 past threshold.';
    })
  );

  // SEC-05
  results.push(
    await executeCase(findSpec('SEC-05'), async () => {
      await resetSandboxDatabase();
      const user = await registerSandboxUser(app, {
        fullName: 'File Sec',
        email: 'filesec@sandbox.test',
        password: 'Password123',
      });

      // Disguised EXE as .pdf
      await user.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', user.csrfToken)
        .attach('file', FAKE_EXE_AS_PDF, { filename: 'malware.pdf', contentType: 'application/pdf' })
        .expect(400);

      // Empty file
      await user.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', user.csrfToken)
        .attach('file', Buffer.alloc(0), { filename: 'empty.pdf', contentType: 'application/pdf' })
        .expect(400);

      // Over 10 MB file
      const huge = Buffer.alloc(10 * 1024 * 1024 + 512, 0x25);
      await user.agent
        .post('/api/documents/upload')
        .set('X-CSRF-Token', user.csrfToken)
        .attach('file', huge, { filename: 'oversized.pdf', contentType: 'application/pdf' })
        .expect(413);

      // Path traversal filename stored safely under random UUID key
      const safeUpload = await uploadSandboxPdf(user, '../../etc/passwd.pdf');
      const storedDoc = await Document.findById(safeUpload.id).select('+storageKey').lean();
      assert.ok(storedDoc.storageKey);
      assert.ok(!storedDoc.storageKey.includes('..'));
      assert.ok(!storedDoc.storageKey.includes('etc'));
      return 'Disguised EXE (400), empty (400), >10MB (413) rejected; traversal neutralized via UUID storageKey.';
    })
  );

  // SEC-06
  results.push(
    await executeCase(findSpec('SEC-06'), async () => {
      await resetSandboxDatabase();
      const user = await registerSandboxUser(app, {
        fullName: 'Input Val',
        email: 'inputval@sandbox.test',
        password: 'Password123',
      });
      await user.agent
        .post('/api/auth/register')
        .set('X-CSRF-Token', user.csrfToken)
        .send({
          fullName: 'A',
          email: 'bad-email-format',
          password: 'short',
          confirmPassword: 'diff',
        })
        .expect(400);

      const doc = await uploadSandboxPdf(user, '=CMD_FORMULA_PROBE.pdf');
      await user.agent
        .post(`/api/documents/${doc.id}/share`)
        .set('X-CSRF-Token', user.csrfToken)
        .send({ email: 'inputval@sandbox.test', permission: 'SUPER_OWNER' })
        .expect(400);

      const csvRes = await user.agent.get('/api/audit-logs/export?range=30d').expect(200);
      assert.ok(csvRes.text.includes("'=CMD_FORMULA_PROBE.pdf"));
      assert.ok(!csvRes.text.includes(',=CMD_FORMULA_PROBE.pdf'));
      return 'Invalid registration (400), invalid share permission (400) rejected; CSV formula neutralized.';
    })
  );

  // SEC-07
  results.push(
    await executeCase(findSpec('SEC-07'), async () => {
      const evilOriginRes = await request(app)
        .get('/api/health')
        .set('Origin', 'https://untrusted-attacker.example')
        .expect(403);
      assert.equal(evilOriginRes.headers['access-control-allow-origin'], undefined);

      const okOriginRes = await request(app)
        .get('/api/health')
        .set('Origin', 'http://localhost:5173')
        .expect(200);
      assert.equal(okOriginRes.headers['access-control-allow-origin'], 'http://localhost:5173');
      assert.equal(okOriginRes.headers['access-control-allow-credentials'], 'true');
      return 'Disallowed Origin rejected (403); explicit allowlist matched without wildcard.';
    })
  );

  // SEC-08
  results.push(
    await executeCase(findSpec('SEC-08'), async () => {
      await resetSandboxDatabase();
      const user = await registerSandboxUser(app, {
        fullName: 'Header Check',
        email: 'headers@sandbox.test',
        password: 'Password123',
      });
      const doc = await uploadSandboxPdf(user, 'metadata-check.pdf');
      assert.equal(doc.storageKey, undefined);

      const listRes = await user.agent.get('/api/documents').expect(200);
      assert.equal(listRes.headers['x-content-type-options'], 'nosniff');
      assert.ok(listRes.headers['x-frame-options'] || listRes.headers['content-security-policy']);
      const serialized = JSON.stringify(listRes.body);
      assert.ok(!serialized.includes('storageKey'));
      assert.ok(!serialized.includes('passwordHash'));
      assert.ok(!serialized.includes('SESSION_SECRET'));
      return 'Helmet headers active; zero storageKey, passwordHash, or secret fields exposed in responses.';
    })
  );

  // SEC-09
  results.push(
    await executeCase(findSpec('SEC-09'), async () => {
      const badJsonRes = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{malformed-json')
        .expect(400);
      assert.equal(badJsonRes.body.error, 'Malformed JSON request body.');
      assert.equal(badJsonRes.body.stack, undefined);

      const user = await registerSandboxUser(app, {
        fullName: 'Error Check',
        email: 'errcheck@sandbox.test',
        password: 'Password123',
      });
      const origFind = Document.find.bind(Document);
      Document.find = () => {
        throw new Error('Simulated internal database stack leak check');
      };
      let serverErrRes;
      try {
        serverErrRes = await user.agent.get('/api/documents').expect(500);
      } finally {
        Document.find = origFind;
      }
      assert.equal(
        serverErrRes.body.error,
        'An internal server error occurred. Please try again later.'
      );
      assert.equal(serverErrRes.body.stack, undefined);
      assert.ok(!JSON.stringify(serverErrRes.body).includes('Simulated internal'));
      return 'Malformed JSON returned safe 400; 500 error suppressed stack trace & internal message.';
    })
  );

  await resetSandboxDatabase();
  const completedAt = new Date();
  const { summary, categories, threatCoverage } = summarizeTests(results);

  return {
    environment: 'isolated-memory-sandbox',
    status: 'COMPLETED',
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    durationMs: completedAt.getTime() - startedAt.getTime(),
    summary,
    categories,
    threatCoverage,
    tests: results,
  };
}

module.exports = {
  runIsolatedSecurityAssessment,
};
