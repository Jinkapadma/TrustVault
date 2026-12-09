/**
 * Isolated child-process runner for TrustVault Phase 5 Security Tests.
 * Never loads server/.env or touches production MongoDB Atlas / user storage.
 */
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs/promises');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'isolated-security-scan-session-secret-1234567890';
process.env.AUDIT_HMAC_SECRET = 'isolated-security-scan-hmac-secret-1234567890';

const { buildNotRunReport } = require('../services/securityTestCatalog');
const { runIsolatedSecurityAssessment } = require('../services/securityAssessmentSuite');

async function main() {
  let mongod;
  let tempStorageDir;
  const startedAt = new Date();

  try {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri, { dbName: 'trustvault_security_sandbox' });
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'trustvault-sec-scan-'));

    const report = await runIsolatedSecurityAssessment({ tempStorageDir });
    process.stdout.write(`${JSON.stringify(report)}\n`);
  } catch (err) {
    const fallback = buildNotRunReport(
      `Isolated sandbox execution failed: ${err?.message || 'Unknown error'}`,
      startedAt
    );
    process.stdout.write(`${JSON.stringify(fallback)}\n`);
  } finally {
    await mongoose.disconnect().catch(() => null);
    if (mongod) {
      await mongod.stop().catch(() => null);
    }
    if (tempStorageDir) {
      await fs.rm(tempStorageDir, { recursive: true, force: true }).catch(() => null);
    }
  }
}

main();
