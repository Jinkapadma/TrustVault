require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { verifyAuditChain } = require('../utils/auditLogger');

async function runVerification() {
  try {
    await connectDB(process.env.MONGO_URI);
    const report = await verifyAuditChain();
    console.log(JSON.stringify(report, null, 2));
    await mongoose.disconnect();
    process.exit(report.valid ? 0 : 1);
  } catch (err) {
    console.error('Audit verification failed:', err.message);
    process.exit(1);
  }
}

runVerification();
