# TrustVault Threat Model, Attack Scenarios & Security Controls

This document covers the security threats, attack scenarios, implemented mitigations, automated security tests, and residual limitations across TrustVault (Phases 1–6).

---

## 1. Unauthorized Access & Broken Access Control / IDOR (Gate G1)
- **Threats Identified:** Direct Object Reference (IDOR) probing via guessed or stolen MongoDB `ObjectId`s, cross-tenant listing/preview/download/deletion, and unauthenticated API calls.
- **Attack Scenarios:**
  - Attacker User B sends `GET /api/documents/<docA_id>/view` or `/download` or `DELETE /api/documents/<docA_id>`.
  - Attacker probes sequential or guessed 24-hex ObjectIds or filters `/api/audit-logs?documentId=<docA_id>`.
- **Mitigations:**
  - `requireAuth` validates Express sessions and loads fresh user identity from MongoDB on every request.
  - `authorizeDocumentAccess` checks ownership (`doc.owner === req.user._id`), explicit server-side `admin` role, or an `ACTIVE` `DocumentShare`.
  - Document queries filter by `owner: req.user._id` or `sharedWith: req.user._id`; non-owners receive `404` and log `UNAUTHORIZED_ACCESS_ATTEMPT` without leaking private filenames.
- **Security Tests:** `documents.test.js` (#6–10), `sharing.test.js` (#13–14), `auditPhase4.test.js` (#12), `securityAssessmentSuite.js` (`G1-01`..`G1-03`), live Render checks (`L-01`, `L-06`).

## 2. Post-Revocation Access & Stale Link Bypass (Gate G2)
- **Threats Identified:** Revoked recipients retaining access via cached browser tabs, old API URLs, or long-lived object storage links.
- **Attack Scenarios:**
  - Recipient bookmarks `/api/documents/:id/view` or `/download` while access is active, then retries immediately after the owner revokes access.
- **Mitigations:**
  - Never issue public URLs or long-lived presigned S3/R2 download URLs.
  - Every preview and download streams through Express after live MongoDB `DocumentShare` verification (`status: 'ACTIVE'`), and `abortActiveStreams()` terminates in-progress downloads when access is revoked.
- **Security Tests:** `sharing.test.js` (#9–15, #18), `securityAssessmentSuite.js` (`G2-01`), live Render check (`L-07`).

## 3. View-Only Bypass & Permission Escalation (Gate G3)
- **Threats Identified:** UI-only download button hiding bypassed via direct HTTP download requests.
- **Attack Scenarios:**
  - `VIEW_ONLY` recipient calls `GET /api/documents/:id/download` directly with `curl` or Axios.
- **Mitigations:**
  - `authorizeDocumentAccess(ACCESS_ACTIONS.DOWNLOAD)` requires `activeShare.permission === 'VIEW_AND_DOWNLOAD'`, rejecting `VIEW_ONLY` with `403` and recording `UNAUTHORIZED_DOWNLOAD_ATTEMPT`.
  - Previews set `X-Content-Type-Options: nosniff` and `Content-Disposition: inline`.
- **Security Tests:** `sharing.test.js` (#3–5), `securityAssessmentSuite.js` (`G3-01`), live Render check (`L-07`).

## 4. Ownership & Privilege Escalation (Gate G4)
- **Threats Identified:** Recipients attempting to re-share, upgrade their own permissions, revoke shares, delete owner documents, or self-assign `role: 'admin'` on signup.
- **Attack Scenarios:**
  - Attacker submits `role: "admin"` inside `POST /api/auth/register`.
  - Recipient submits `PATCH /api/documents/:id/share/:shareId` or `POST /api/documents/:id/share`.
- **Mitigations:**
  - Registration always hardcodes `role: 'user'` server-side; `requireAdmin` reads DB-persisted `User.role`.
  - `MANAGE_SHARE` and `DELETE` strictly require ownership (or admin for non-delete management).
- **Security Tests:** `sharing.test.js` (#6–8), `securityAssessmentSuite.js` (`G4-01`, `G4-02`), live Render checks (`L-03`, `L-07`, `L-08`).

## 5. Audit Record Tampering, Deletion, Truncation & Concurrency (Gate G5)
- **Threats Identified:** Modifying audit entries, deleting middle or tail audit entries, splicing hashes, concurrent write race forks, duplicate logical event injection, and fail-open audit errors.
- **Mitigations:**
  - Zero `POST`/`PUT`/`PATCH`/`DELETE` routes on `/api/audit` or `/api/audit-logs`.
  - HMAC-SHA256 `entryHash` computed over canonicalized entry payload + `previousHash` using server-only `AUDIT_HMAC_SECRET`.
  - `AuditCheckpoint` signs highest committed `(latestSequence, latestHash, totalChainedEntries)` to catch tail deletions.
  - `auditWriteQueue` serializes appends in-process; sparse unique `eventId` index prevents duplicate logical events; document mutations roll back if audit creation fails.
- **Security Tests:** `sharing.test.js` (#16–17), `auditPhase4.test.js` (#1–22), `securityAssessmentSuite.js` (`G5-01`, `G5-02`).

## 6. Authentication, Session, CSRF, CORS, File Upload & Injection Threats
- **Attack Scenarios & Mitigations:**
  - **Brute-force & Credential Theft:** `bcryptjs` (`12` rounds), `passwordHash` (`select: false`), `authLimiter`, failed login auditing.
  - **Session Fixation & CSRF:** `HttpOnly`, `Secure` (prod/Render), `SameSite=None` (HTTPS cross-origin) / `Lax` (local dev), `req.session.regenerate()` on auth, `req.session.destroy()` on logout, constant-time `X-CSRF-Token` validation.
  - **CORS & XSS / Polyglots:** Explicit origin allowlist (`never * with credentials`), magic-byte file signature checks (`%PDF-`, PNG, JPEG), `10 MB` upload cap, random UUID `storageKey`, `X-Content-Type-Options: nosniff`, Helmet headers, React JSX auto-escaping.
  - **NoSQL Injection & Formula Injection:** Explicit `typeof === 'string'` validation, `ObjectId.isValid` guards, `escapeRegex` search escaping, and CSV formula prefix quoting (`'`).
- **Security Tests:** `auth.test.js` (#1–8), `documents.test.js` (#1–14), `securityAssessmentSuite.js` (`SEC-01`–`SEC-09`), `finalAuditSuite.test.js` (#1–4).

---

## Remaining Limitations & Risk Boundaries
1. **Hash Chaining vs. Compromised DB Admin:** HMAC hash chaining and application-level read-only routes make tampering detectable, **not cryptographically impossible** if an attacker compromises both MongoDB Atlas admin access and `AUDIT_HMAC_SECRET`. External WORM/SIEM forwarding would be required for absolute immutability.
2. **Single-Instance Queue:** `auditWriteQueue` serializes chain appends inside one Node process (`WEB_CONCURRENCY=1`). Scaling horizontally across multiple Node workers requires MongoDB multi-document transactions on a replica set or distributed locking.
3. **Production Storage Configuration on Render:** `storageService.js` relies on Cloudflare R2 (`R2_*`) for durable cloud storage; without `R2_*` and `NODE_ENV=production` configured on Render, uploads fall back to Render's ephemeral local disk.
4. **Live Sandbox Binary on Render Free Tier:** `MongoMemoryServer` downloads `mongod` at runtime if uncached, timing out `POST /api/security/scan` on Render (`18 NOT RUN`).
5. **Cross-Origin Third-Party Cookie Policies:** Browsers blocking third-party `SameSite=None` cookies between `vercel.app` and `onrender.com` can drop sessions unless `/api` is served under a first-party proxy/domain.
