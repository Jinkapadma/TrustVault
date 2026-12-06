const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-session-secret-that-is-sufficiently-long-123456';

const { createApp } = require('../app');
const User = require('../models/User');
const { AuditLog, AUDIT_ACTIONS } = require('../models/AuditLog');

function extractCookieValue(setCookieHeader, cookieName = 'trustvault.sid') {
  if (!Array.isArray(setCookieHeader)) return null;
  const match = setCookieHeader.find((c) => c.startsWith(`${cookieName}=`));
  if (!match) return null;
  return match.split(';')[0];
}

describe('TrustVault Phase 1 Authentication & Security API', () => {
  let mongod;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri, { dbName: 'trustvault' });
    app = createApp({
      mongoClient: mongoose.connection.getClient(),
      sessionSecret: process.env.SESSION_SECRET,
      isProduction: false,
      clientOrigin: 'http://localhost:5173',
    });
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      AuditLog.deleteMany({}),
      mongoose.connection.db.collection('sessions').deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  it('1. GET /api/health returns ok and verifies MongoDB connection', async () => {
    assert.equal(mongoose.connection.readyState, 1);
    assert.equal(mongoose.connection.name, 'trustvault');

    const res = await request(app).get('/api/health').expect(200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.service, 'TrustVault API');
    assert.equal(res.body.database, 'connected');
  });

  it('2. GET /api/auth/csrf reuses the existing session token across requests', async () => {
    const agent = request.agent(app);

    const first = await agent.get('/api/auth/csrf').expect(200);
    assert.equal(typeof first.body.csrfToken, 'string');
    assert.ok(first.body.csrfToken.length >= 32);

    const second = await agent.get('/api/auth/csrf').expect(200);
    assert.equal(second.body.csrfToken, first.body.csrfToken);
  });

  it('3. Rejects POST auth mutations without a valid CSRF token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Alice Example',
        email: 'alice@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      })
      .expect(403);

    assert.match(res.body.error, /csrf/i);
  });

  it('4. Registers a new user, hashes password, regenerates session, and enforces validation', async () => {
    const agent = request.agent(app);

    const csrfRes = await agent.get('/api/auth/csrf').expect(200);
    const initialCookie = extractCookieValue(csrfRes.headers['set-cookie']);
    assert.ok(initialCookie);

    // Reject weak / invalid input
    await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfRes.body.csrfToken)
      .send({
        fullName: 'A',
        email: 'not-an-email',
        password: 'short',
      })
      .expect(400);

    // Reject NoSQL object injection attempt
    await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfRes.body.csrfToken)
      .send({
        fullName: 'Inject User',
        email: { $ne: null },
        password: 'Password123',
      })
      .expect(400);

    // Valid registration
    const regRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfRes.body.csrfToken)
      .send({
        fullName: 'Jane Doe',
        email: 'Jane.Doe@Company.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      })
      .expect(201);

    assert.equal(regRes.body.user.fullName, 'Jane Doe');
    assert.equal(regRes.body.user.email, 'jane.doe@company.com');
    assert.equal(regRes.body.user.role, 'user');
    assert.equal(regRes.body.user.passwordHash, undefined);

    // Verify session was regenerated
    const newCookie = extractCookieValue(regRes.headers['set-cookie']);
    assert.ok(newCookie);
    assert.notEqual(newCookie, initialCookie);

    // Verify HttpOnly and SameSite=Lax cookie flags
    const rawCookie = regRes.headers['set-cookie'].find((c) =>
      c.startsWith('trustvault.sid=')
    );
    assert.match(rawCookie, /HttpOnly/i);
    assert.match(rawCookie, /SameSite=Lax/i);

    // Verify password is stored hashed in DB
    const dbUser = await User.findOne({ email: 'jane.doe@company.com' }).select('+passwordHash');
    assert.ok(dbUser);
    assert.notEqual(dbUser.passwordHash, 'Password123');
    assert.ok(dbUser.passwordHash.startsWith('$2'));
  });

  it('5. Rejects duplicate email registration (case-insensitive)', async () => {
    const agent = request.agent(app);
    const csrf1 = (await agent.get('/api/auth/csrf').expect(200)).body.csrfToken;

    await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf1)
      .send({
        fullName: 'Original User',
        email: 'dup@company.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      })
      .expect(201);

    const agent2 = request.agent(app);
    const csrf2 = (await agent2.get('/api/auth/csrf').expect(200)).body.csrfToken;

    const dupRes = await agent2
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf2)
      .send({
        fullName: 'Duplicate User',
        email: 'DUP@company.com',
        password: 'Password456',
        confirmPassword: 'Password456',
      })
      .expect(409);

    assert.match(dupRes.body.error, /already exists/i);
  });

  it('6. Logs in, persists session on /api/auth/me, rejects wrong password, and records audit logs safely', async () => {
    const regAgent = request.agent(app);
    const regCsrf = (await regAgent.get('/api/auth/csrf').expect(200)).body.csrfToken;

    await regAgent
      .post('/api/auth/register')
      .set('X-CSRF-Token', regCsrf)
      .send({
        fullName: 'Security User',
        email: 'security@company.com',
        password: 'StrongPassword99',
        confirmPassword: 'StrongPassword99',
      })
      .expect(201);

    // Unauthenticated /api/auth/me returns 401
    await request(app).get('/api/auth/me').expect(401);

    // Failed login attempt
    const loginAgent = request.agent(app);
    const loginCsrfRes = await loginAgent.get('/api/auth/csrf').expect(200);
    const preLoginCookie = extractCookieValue(loginCsrfRes.headers['set-cookie']);

    await loginAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', loginCsrfRes.body.csrfToken)
      .send({
        email: 'security@company.com',
        password: 'WrongPassword123',
      })
      .expect(401);

    // Successful login
    const loginRes = await loginAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', loginCsrfRes.body.csrfToken)
      .send({
        email: 'security@company.com',
        password: 'StrongPassword99',
      })
      .expect(200);

    assert.equal(loginRes.body.user.fullName, 'Security User');
    assert.equal(loginRes.body.user.email, 'security@company.com');

    // Session regenerated on login
    const postLoginCookie = extractCookieValue(loginRes.headers['set-cookie']);
    assert.ok(postLoginCookie);
    assert.notEqual(postLoginCookie, preLoginCookie);

    // Session persists across requests (simulates browser refresh GET /api/auth/me)
    const meRes = await loginAgent.get('/api/auth/me').expect(200);
    assert.equal(meRes.body.user.email, 'security@company.com');
    assert.equal(meRes.body.user.fullName, 'Security User');

    // Verify AuditLog records for failed and successful login without passwords
    const logs = await AuditLog.find({}).sort({ timestamp: 1 }).lean();
    const failedLog = logs.find((l) => l.action === AUDIT_ACTIONS.AUTH_LOGIN_FAILURE);
    const successLog = logs.find((l) => l.action === AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS);

    assert.ok(failedLog);
    assert.equal(failedLog.actor.email, 'security@company.com');
    assert.equal(failedLog.metadata.reason, 'invalid_password');
    assert.equal(JSON.stringify(failedLog).includes('WrongPassword123'), false);
    assert.equal(JSON.stringify(failedLog).includes('passwordHash'), false);

    assert.ok(successLog);
    assert.equal(successLog.actor.email, 'security@company.com');
    assert.equal(JSON.stringify(successLog).includes('StrongPassword99'), false);
    assert.equal(JSON.stringify(successLog).includes('passwordHash'), false);
  });

  it('7. Destroys session on logout and revokes /api/auth/me access', async () => {
    const agent = request.agent(app);
    const csrf1 = (await agent.get('/api/auth/csrf').expect(200)).body.csrfToken;

    const regRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf1)
      .send({
        fullName: 'Logout Tester',
        email: 'logout@company.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      })
      .expect(201);

    const postRegCsrf = regRes.body.csrfToken;

    // Logout without CSRF should fail
    await agent.post('/api/auth/logout').expect(403);

    // Logout with regenerated session's CSRF token succeeds
    await agent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', postRegCsrf)
      .expect(200);

    // Subsequent /api/auth/me must fail with 401
    await agent.get('/api/auth/me').expect(401);
  });

  it('8. Audit logs have no update or delete endpoints', async () => {
    await request(app).delete('/api/audit-logs/123').expect(404);
    await request(app).patch('/api/audit-logs/123').expect(404);
    await request(app).put('/api/audit/123').expect(404);
  });
});

