# TrustVault Threat Model & Audit Security Controls

This document outlines key security threats identified across TrustVault (with dedicated focus on Phase 4 tamper-evident audit logging, activity monitoring, and access control) and the implemented mitigations and residual boundaries.

---

## 1. Audit Record Modification
- **Threat:** An attacker or malicious user alters fields of a persisted audit record (e.g., changing `actor.email`, `metadata.originalName`, `action`, `severity`, or `result`) to conceal unauthorized document access or frame another user.
- **Mitigations:**
  - Every new audit record computes an HMAC-SHA256 `entryHash` over a canonicalized payload (`eventId`, `sequence`, `previousHash`, `action`, `result`, `severity`, `actor`, `documentId`, `recipient`, `timestamp`, sorted `metadata`) keyed with server-only `AUDIT_HMAC_SECRET`.
  - No `PUT`, `PATCH`, or update API routes exist for audit entries.
  - `GET /api/audit-logs/verify` (admin-only) recomputes every record's `entryHash` and reports tampering immediately (`HTTP 409`).
- **Residual Risk:** If a privileged attacker compromises both the MongoDB Atlas admin credentials and the server's `AUDIT_HMAC_SECRET`, they could rewrite records and recompute hashes offline unless an external checkpoint/WORM sink is used.

## 2. Audit Record Deletion (Middle Gaps & Tail Truncation)
- **Threat:** Records are deleted directly from MongoDB to erase evidence of malicious downloads or revocations.
- **Mitigations:**
  - No `DELETE` endpoint exists on `/api/audit` or `/api/audit-logs`.
  - Sequential monotonic `sequence` numbers + `previousHash` chaining immediately expose middle deletions as both sequence gaps and broken `previousHash` links.
  - An independent `AuditCheckpoint` model stores an HMAC-signed snapshot of `latestSequence`, `latestHash`, and `totalChainedEntries`, catching trailing deletions or full collection truncation.

## 3. Hash-Chain Manipulation
- **Threat:** An attacker strips hashes, reorders entries, or attempts to splice a forked chain.
- **Mitigations:**
  - `verifyAuditChain()` validates sequence continuity (`1..N`), timestamp monotonicity, `previousHash` equality against the preceding record's `entryHash`, `entryHash` HMAC verification, duplicate `eventId` detection, and `AuditCheckpoint` HMAC verification.

## 4. Unauthorized Audit Access & Cross-Tenant IDOR
- **Threat:** User A queries `/api/audit-logs`, `/api/audit-logs/:id`, `/api/audit-logs/summary`, or `/api/audit-logs/export` with guessed IDs or filters (`documentId`, `userId`) to spy on User B's private documents or admin logs.
- **Mitigations:**
  - All audit routes require verified Express sessions (`requireAuth`).
  - Ordinary users are strictly scoped to events on documents they currently own or events they themselves performed; requesting `?documentId=<otherDocId>`, `?userId=<otherUserId>`, or `/api/audit-logs/:otherRecordId` fails server-side with `HTTP 403` and logs a `PERMISSION_DENIED` / `UNAUTHORIZED_ACCESS_ATTEMPT` security event.
  - Full global chain verification (`/api/audit-logs/verify`) requires server-side `role === 'admin'` (`requireAdmin`).

## 5. Concurrent Writes Corrupting Chain Order
- **Threat:** Simultaneous requests (parallel uploads, logins, or shares) read the same tail `sequence` and `previousHash`, creating forked chains or duplicate sequence numbers.
- **Mitigations:**
  - `recordAuditEvent()` serializes writes through an in-process promise queue (`auditWriteQueue`) so each write awaits completion of the previous `(sequence, previousHash)` append before reading the latest chain head and writing.
  - Note: Across horizontally scaled multi-process Node instances, database-level distributed locking or MongoDB multi-document transactions on a replica set would be required alongside `auditWriteQueue`.

## 6. Audit Logging Failure (Fail-Open vs. Fail-Closed)
- **Threat:** An operation (upload, share, permission change, revocation, download, delete, CSV export) succeeds while audit persistence fails, allowing unrecorded stealth activity.
- **Mitigations:**
  - Document mutations and exports treat audit failure as critical: uploads remove stored objects and roll back DB documents; shares, permission updates, revocations, and deletes roll back state changes before returning `500` when `recordAuditEvent()` fails.
  - Exports persist `AUDIT_EXPORT` before delivering the CSV payload and never trigger recursive export logging.
  - Denied authorization attempts (`UNAUTHORIZED_ACCESS_ATTEMPT`, `UNAUTHORIZED_DOWNLOAD_ATTEMPT`, `PERMISSION_DENIED`) use `recordSecurityEventSafe()` so denial responses (`403`/`404`) are still enforced cleanly even under transient audit write errors.

## 7. Missing Audit Events & Duplicate Logical Events
- **Threat:** Retry loops record duplicate logical events or skip security-critical failures; CSV exports allow spreadsheet formula injection (`=`, `+`, `-`, `@`).
- **Mitigations:**
  - Every audit event carries a unique `eventId` backed by a MongoDB unique sparse index (`eventId_1`) and pre-write duplicate checks rejecting duplicate logical event IDs (`DUPLICATE_AUDIT_EVENT`).
  - CSV exports sanitize values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a leading `'` to neutralize DDE/formula execution in Excel and Google Sheets.
  - Passwords, hashes, session secrets, R2 credentials, and private storage keys are stripped by `sanitizeMetadata()` and never written to `AuditLog`.
