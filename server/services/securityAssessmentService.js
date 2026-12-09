const crypto = require('crypto');
const path = require('path');
const { execFile } = require('child_process');
const { SecurityScanReport } = require('../models/SecurityScanReport');
const { AUDIT_ACTIONS, AUDIT_RESULTS } = require('../models/AuditLog');
const { recordAuditEvent } = require('../utils/auditLogger');
const {
  CATEGORY_METADATA,
  TEST_CATALOG,
  buildNotRunReport,
} = require('./securityTestCatalog');

const RUNNER_SCRIPT_PATH = path.resolve(__dirname, '../scripts/runSecuritySuite.js');

let activeScanPromise = null;

function buildScrubbedSandboxEnv() {
  const safeKeys = [
    'PATH',
    'Path',
    'SystemRoot',
    'SYSTEMROOT',
    'ComSpec',
    'TEMP',
    'TMP',
    'HOME',
    'USERPROFILE',
    'APPDATA',
    'LOCALAPPDATA',
    'PROGRAMDATA',
    'MONGOMS_DOWNLOAD_DIR',
    'MONGOMS_VERSION',
  ];

  const env = {
    NODE_ENV: 'test',
  };

  for (const key of safeKeys) {
    if (process.env[key]) {
      env[key] = process.env[key];
    }
  }
  return env;
}

function runIsolatedSubprocess() {
  return new Promise((resolve) => {
    const startedAt = new Date();
    execFile(
      process.execPath,
      [RUNNER_SCRIPT_PATH],
      {
        cwd: path.resolve(__dirname, '../..'),
        env: buildScrubbedSandboxEnv(),
        timeout: 90000,
        maxBuffer: 4 * 1024 * 1024,
      },
      (err, stdout, stderr) => {
        if (err && (!stdout || !stdout.trim())) {
          resolve(
            buildNotRunReport(
              `Sandbox runner failed (${err.message})${stderr ? `: ${stderr.slice(0, 300)}` : ''}`,
              startedAt
            )
          );
          return;
        }

        const lines = String(stdout || '')
          .trim()
          .split(/\r?\n/)
          .filter(Boolean);
        const lastLine = lines[lines.length - 1] || '';
        try {
          const parsed = JSON.parse(lastLine);
          resolve(parsed);
        } catch (parseErr) {
          resolve(
            buildNotRunReport(
              `Unable to parse sandbox scan output: ${parseErr.message}`,
              startedAt
            )
          );
        }
      }
    );
  });
}

function formatSecurityReportMarkdown(report) {
  const lines = [];
  lines.push('# TrustVault Security Test & Vulnerability Assessment Report');
  lines.push('');
  lines.push(`- **Scan ID:** \`${report.scanId || 'N/A'}\``);
  lines.push(`- **Execution Environment:** \`${report.environment || 'isolated-memory-sandbox'}\``);
  lines.push(
    `- **Started At (UTC):** ${report.startedAt ? new Date(report.startedAt).toISOString() : 'N/A'}`
  );
  lines.push(
    `- **Completed At (UTC):** ${
      report.completedAt ? new Date(report.completedAt).toISOString() : 'N/A'
    }`
  );
  lines.push(`- **Total Duration:** ${report.durationMs ?? 0} ms`);
  lines.push(
    `- **Results Summary:** **${report.summary?.passed ?? 0} PASS** | **${
      report.summary?.failed ?? 0
    } FAIL** | **${report.summary?.notRun ?? 0} NOT RUN** (of ${report.summary?.total ?? 0} total checks)`
  );
  lines.push('');
  lines.push(
    '> **Scope Notice:** Results reflect executed automated checks against TrustVault inside an isolated sandbox database and temporary directory. This report does not constitute formal third-party security certification.'
  );
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('## 1. Hard-Gate Security Summary (G1–G5 & Additional Controls)');
  lines.push('');
  lines.push('| Category | Description | Passed | Failed | Not Run | Total |');
  lines.push('| --- | --- | ---: | ---: | ---: | ---: |');
  for (const cat of report.categories || []) {
    lines.push(
      `| ${cat.title} | ${cat.description} | ${cat.passed} | ${cat.failed} | ${cat.notRun} | ${cat.total} |`
    );
  }
  lines.push('');
  lines.push('## 2. Detailed Test Results & Evidence');
  lines.push('');
  lines.push('| Req ID | Category | Test Name | Severity | Result | Duration | Observed Evidence / Error Details |');
  lines.push('| --- | --- | --- | --- | --- | ---: | --- |');
  for (const t of report.tests || []) {
    const detail = t.status === 'PASS' ? t.evidence || 'Passed' : t.errorDetails || 'Not executed';
    lines.push(
      `| \`${t.requirementId}\` | ${t.category} | ${t.name} | ${t.severity} | **${t.status}** | ${t.executionTimeMs} ms | ${String(detail).replace(/\|/g, '\\|')} |`
    );
  }
  lines.push('');

  const failedTests = (report.tests || []).filter((t) => t.status === 'FAIL');
  const notRunTests = (report.tests || []).filter((t) => t.status === 'NOT RUN');

  lines.push('## 3. Failed Checks & Vulnerability Findings');
  lines.push('');
  if (failedTests.length === 0) {
    lines.push('None detected in this scan run.');
  } else {
    for (const f of failedTests) {
      lines.push(`- **${f.requirementId} (${f.severity}) — ${f.name}**`);
      lines.push(`  - **Error Details:** ${f.errorDetails || 'Assertion failed.'}`);
      lines.push(`  - **Recommended Fix:** ${f.recommendation || 'Inspect route authorization and middleware.'}`);
    }
  }
  lines.push('');

  lines.push('## 4. Unexecuted (`NOT RUN`) Checks');
  lines.push('');
  if (notRunTests.length === 0) {
    lines.push('All automated security checks executed.');
  } else {
    for (const n of notRunTests) {
      lines.push(`- **${n.requirementId} — ${n.name}:** ${n.errorDetails || 'Skipped or sandbox unavailable.'}`);
    }
  }
  lines.push('');

  lines.push('## 5. Threat Coverage Matrix');
  lines.push('');
  lines.push('| Threat Area | Gate | Coverage Status | Verified Controls |');
  lines.push('| --- | --- | --- | --- |');
  for (const row of report.threatCoverage || []) {
    lines.push(
      `| ${row.threat} | ${row.category} | ${row.status} | ${(row.checkedControls || []).join(', ')} |`
    );
  }
  lines.push('');

  return lines.join('\n');
}

async function runAndPersistSecurityScan({ triggerUser = null, req = null } = {}) {
  const raw = await runIsolatedSubprocess();
  const scanId = crypto.randomUUID();
  const status =
    raw.summary?.notRun === raw.summary?.total
      ? 'FAILED'
      : raw.summary?.failed > 0 || raw.summary?.notRun > 0
      ? 'PARTIAL'
      : 'COMPLETED';

  const doc = await SecurityScanReport.create({
    scanId,
    triggeredBy: triggerUser
      ? {
          userId: triggerUser._id || triggerUser.id || null,
          email: triggerUser.email || null,
          fullName: triggerUser.fullName || null,
        }
      : { userId: null, email: null, fullName: null },
    environment: raw.environment || 'isolated-memory-sandbox',
    status,
    startedAt: raw.startedAt ? new Date(raw.startedAt) : new Date(),
    completedAt: raw.completedAt ? new Date(raw.completedAt) : new Date(),
    durationMs: raw.durationMs ?? 0,
    summary: raw.summary,
    categories: raw.categories,
    threatCoverage: raw.threatCoverage,
    tests: raw.tests,
  });

  const savedObj = doc.toObject();

  if (triggerUser) {
    await recordAuditEvent({
      actor: {
        userId: triggerUser._id || triggerUser.id,
        email: triggerUser.email,
        fullName: triggerUser.fullName,
        role: triggerUser.role,
      },
      action: AUDIT_ACTIONS.SECURITY_SCAN_RUN,
      result: status === 'FAILED' ? AUDIT_RESULTS.FAILURE : AUDIT_RESULTS.SUCCESS,
      req,
      metadata: {
        scanId,
        environment: savedObj.environment,
        total: savedObj.summary.total,
        passed: savedObj.summary.passed,
        failed: savedObj.summary.failed,
        notRun: savedObj.summary.notRun,
      },
    }).catch(() => null);
  }

  return savedObj;
}

async function executeSecurityScan(options = {}) {
  if (activeScanPromise) {
    return activeScanPromise;
  }
  activeScanPromise = runAndPersistSecurityScan(options).finally(() => {
    activeScanPromise = null;
  });
  return activeScanPromise;
}

function getSecurityCatalogOverview() {
  return {
    categories: CATEGORY_METADATA,
    tests: TEST_CATALOG.map((spec) => ({
      ...spec,
      status: 'NOT RUN',
      executionTimeMs: 0,
      evidence: null,
      errorDetails: null,
    })),
  };
}

module.exports = {
  executeSecurityScan,
  formatSecurityReportMarkdown,
  getSecurityCatalogOverview,
};
