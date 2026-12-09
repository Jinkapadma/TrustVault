const CATEGORY_METADATA = Object.freeze([
  {
    id: 'G1',
    title: 'G1 Unauthorized Access Prevention',
    description: 'Blocks unauthenticated requests, cross-user IDOR, and guessed ObjectIds.',
  },
  {
    id: 'G2',
    title: 'G2 Immediate Revocation',
    description: 'Revoked recipients immediately lose list, preview, download, and URL access.',
  },
  {
    id: 'G3',
    title: 'G3 Permission Enforcement',
    description: 'Backend enforces VIEW_ONLY download blocks and VIEW_AND_DOWNLOAD streams.',
  },
  {
    id: 'G4',
    title: 'G4 Owner-Only Controls',
    description: 'Sharing, revocation, deletion, and admin privileges remain strictly owner/server controlled.',
  },
  {
    id: 'G5',
    title: 'G5 Tamper-Evident Audit',
    description: 'Detects modified, deleted, missing, duplicated, or reordered audit chain records.',
  },
  {
    id: 'ADDITIONAL',
    title: 'Additional Security & Hardening Checks',
    description: 'Verifies auth, sessions, CSRF, rate limits, file/input validation, CORS, headers, and errors.',
  },
]);

const TEST_CATALOG = Object.freeze([
  {
    requirementId: 'G1-01',
    category: 'G1',
    name: 'Reject unauthenticated requests across protected endpoints',
    severity: 'CRITICAL',
    recommendation: 'Keep requireAuth middleware enforced before every document, share, and audit route.',
  },
  {
    requirementId: 'G1-02',
    category: 'G1',
    name: 'Prevent cross-user document listing, preview, download, and deletion (IDOR)',
    severity: 'CRITICAL',
    recommendation: 'Scope queries by req.user._id ownership and authorize every document ID server-side.',
  },
  {
    requirementId: 'G1-03',
    category: 'G1',
    name: 'Block guessed ObjectIds and malformed document/audit IDs',
    severity: 'HIGH',
    recommendation: 'Validate ObjectId syntax first and reject unknown IDs without revealing existence.',
  },
  {
    requirementId: 'G2-01',
    category: 'G2',
    name: 'Immediate access revocation blocks all subsequent preview, download, and cached URLs',
    severity: 'CRITICAL',
    recommendation: 'Check active DocumentShare status in MongoDB on every stream request; avoid static presigned URLs.',
  },
  {
    requirementId: 'G3-01',
    category: 'G3',
    name: 'Enforce VIEW_ONLY download denial and VIEW_AND_DOWNLOAD streaming on backend',
    severity: 'HIGH',
    recommendation: 'Enforce permission checks inside authorizeDocumentAccess middleware rather than UI hiding alone.',
  },
  {
    requirementId: 'G4-01',
    category: 'G4',
    name: 'Block unauthorized sharing, permission escalation, revocation, and self-assigned admin role',
    severity: 'CRITICAL',
    recommendation: 'Ignore client-supplied role fields during registration and restrict share mutations to owners/admins.',
  },
  {
    requirementId: 'G4-02',
    category: 'G4',
    name: 'Enforce server-controlled administrator privileges on sensitive verification routes',
    severity: 'CRITICAL',
    recommendation: 'Gate global audit verification via requireAdmin reading server-persisted User.role.',
  },
  {
    requirementId: 'G5-01',
    category: 'G5',
    name: 'Verify audit uniqueness, monotonic sequencing, and concurrent hash-chain integrity',
    severity: 'HIGH',
    recommendation: 'Serialize chain writes via auditWriteQueue and enforce unique eventId indexing.',
  },
  {
    requirementId: 'G5-02',
    category: 'G5',
    name: 'Detect modified, deleted, trailing-truncated, and out-of-order audit records',
    severity: 'CRITICAL',
    recommendation: 'Maintain HMAC-SHA256 chaining paired with independent AuditCheckpoint validation.',
  },
  {
    requirementId: 'SEC-01',
    category: 'ADDITIONAL',
    name: 'Verify bcrypt password hashing, failure logging, and zero passwordHash leakage',
    severity: 'CRITICAL',
    recommendation: 'Use bcryptjs (>=12 rounds) and exclude passwordHash from all API JSON serializers.',
  },
  {
    requirementId: 'SEC-02',
    category: 'ADDITIONAL',
    name: 'Verify HttpOnly SameSite cookies, session regeneration on login, and logout destruction',
    severity: 'HIGH',
    recommendation: 'Regenerate express-session on auth transitions and destroy sessions cleanly on logout.',
  },
  {
    requirementId: 'SEC-03',
    category: 'ADDITIONAL',
    name: 'Enforce session-bound CSRF token validation and token reuse across GET /csrf',
    severity: 'HIGH',
    recommendation: 'Require X-CSRF-Token on all state-changing routes and reuse the session CSRF secret.',
  },
  {
    requirementId: 'SEC-04',
    category: 'ADDITIONAL',
    name: 'Enforce rate limiting thresholds and standard RateLimit response headers',
    severity: 'MEDIUM',
    recommendation: 'Apply express-rate-limit across auth, upload, and general API routes.',
  },
  {
    requirementId: 'SEC-05',
    category: 'ADDITIONAL',
    name: 'Block disguised executables, empty files, oversized (>10MB) files, and path traversal names',
    severity: 'HIGH',
    recommendation: 'Inspect magic-byte file signatures, enforce 10 MB Multer limits, and store via random UUID keys.',
  },
  {
    requirementId: 'SEC-06',
    category: 'ADDITIONAL',
    name: 'Enforce server input validation and CSV spreadsheet formula-injection sanitization',
    severity: 'MEDIUM',
    recommendation: 'Validate all payloads server-side and prefix dangerous CSV leading characters with quotes.',
  },
  {
    requirementId: 'SEC-07',
    category: 'ADDITIONAL',
    name: 'Reject disallowed cross-origin requests and prohibit wildcard CORS with credentials',
    severity: 'HIGH',
    recommendation: 'Use explicit origin allowlists when credentials: true is configured.',
  },
  {
    requirementId: 'SEC-08',
    category: 'ADDITIONAL',
    name: 'Enforce Helmet security headers and prevent exposure of internal storage keys or secrets',
    severity: 'HIGH',
    recommendation: 'Enable Helmet defaults and mark storageKey / credentials select: false in schemas.',
  },
  {
    requirementId: 'SEC-09',
    category: 'ADDITIONAL',
    name: 'Return safe JSON error responses without leaking internal stack traces',
    severity: 'MEDIUM',
    recommendation: 'Handle malformed JSON and 500 errors through centralized errorHandler without stack output.',
  },
]);

function summarizeTests(tests) {
  const summary = {
    total: tests.length,
    passed: tests.filter((t) => t.status === 'PASS').length,
    failed: tests.filter((t) => t.status === 'FAIL').length,
    notRun: tests.filter((t) => t.status === 'NOT RUN').length,
  };

  const categories = CATEGORY_METADATA.map((meta) => {
    const group = tests.filter((t) => t.category === meta.id);
    return {
      ...meta,
      total: group.length,
      passed: group.filter((t) => t.status === 'PASS').length,
      failed: group.filter((t) => t.status === 'FAIL').length,
      notRun: group.filter((t) => t.status === 'NOT RUN').length,
    };
  });

  const deriveThreatStatus = (reqIds) => {
    const matching = tests.filter((t) => reqIds.includes(t.requirementId));
    if (matching.length === 0 || matching.some((t) => t.status === 'NOT RUN')) {
      return matching.some((t) => t.status === 'FAIL') ? 'EXPOSED_FAIL' : 'UNVERIFIED';
    }
    return matching.every((t) => t.status === 'PASS') ? 'COVERED_PASS' : 'EXPOSED_FAIL';
  };

  const threatCoverage = [
    {
      threat: 'Broken Access Control & Cross-Tenant IDOR',
      category: 'G1',
      status: deriveThreatStatus(['G1-01', 'G1-02', 'G1-03']),
      checkedControls: ['G1-01', 'G1-02', 'G1-03'],
    },
    {
      threat: 'Stale Share & Post-Revocation Access Bypass',
      category: 'G2',
      status: deriveThreatStatus(['G2-01']),
      checkedControls: ['G2-01'],
    },
    {
      threat: 'View-Only Download & Permission Bypass',
      category: 'G3',
      status: deriveThreatStatus(['G3-01']),
      checkedControls: ['G3-01'],
    },
    {
      threat: 'Privilege Escalation & Unauthorized Share Management',
      category: 'G4',
      status: deriveThreatStatus(['G4-01', 'G4-02']),
      checkedControls: ['G4-01', 'G4-02'],
    },
    {
      threat: 'Audit Log Tampering, Truncation & Replay',
      category: 'G5',
      status: deriveThreatStatus(['G5-01', 'G5-02']),
      checkedControls: ['G5-01', 'G5-02'],
    },
    {
      threat: 'Weak Password Storage, Session Hijacking & CSRF',
      category: 'ADDITIONAL',
      status: deriveThreatStatus(['SEC-01', 'SEC-02', 'SEC-03']),
      checkedControls: ['SEC-01', 'SEC-02', 'SEC-03'],
    },
    {
      threat: 'Credential Brute-Force / Missing Rate Limits',
      category: 'ADDITIONAL',
      status: deriveThreatStatus(['SEC-04']),
      checkedControls: ['SEC-04'],
    },
    {
      threat: 'Malicious Uploads, Path Traversal & Formula Injection',
      category: 'ADDITIONAL',
      status: deriveThreatStatus(['SEC-05', 'SEC-06']),
      checkedControls: ['SEC-05', 'SEC-06'],
    },
    {
      threat: 'CORS Misconfiguration, Secret Exposure & Stack Trace Leakage',
      category: 'ADDITIONAL',
      status: deriveThreatStatus(['SEC-07', 'SEC-08', 'SEC-09']),
      checkedControls: ['SEC-07', 'SEC-08', 'SEC-09'],
    },
  ];

  return { summary, categories, threatCoverage };
}

function buildNotRunReport(reason, startedAt = new Date()) {
  const tests = TEST_CATALOG.map((spec) => ({
    ...spec,
    status: 'NOT RUN',
    executionTimeMs: 0,
    evidence: null,
    errorDetails: reason,
  }));
  const completedAt = new Date();
  const { summary, categories, threatCoverage } = summarizeTests(tests);

  return {
    environment: 'isolated-memory-sandbox',
    status: 'FAILED',
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    durationMs: completedAt.getTime() - startedAt.getTime(),
    summary,
    categories,
    threatCoverage,
    tests,
  };
}

module.exports = {
  CATEGORY_METADATA,
  TEST_CATALOG,
  summarizeTests,
  buildNotRunReport,
};
