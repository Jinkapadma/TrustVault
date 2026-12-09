# TrustVault

TrustVault is a secure, enterprise-style document-sharing web application built with React, Tailwind CSS, Express.js, and MongoDB Atlas.

## Implemented Phases

### Phase 1 — Authentication & Enterprise UI
- Responsive split-screen landing experience (**Home**, **About**, **Features**, **Contact**) with TrustVault branding and fixed top navigation.
- User registration and login with `bcryptjs` password hashing (`12` salt rounds).
- Session-backed authentication stored in MongoDB (`connect-mongo`) with `HttpOnly`, `SameSite=Lax`, and production `Secure` cookies, plus session regeneration on login/registration.
- Session-bound CSRF token verification (`X-CSRF-Token`) and rate limiting.

### Phase 2 — Secure Document Management
- Private document upload (`POST /api/documents/upload`) restricted to PDF, PNG, JPG, and JPEG up to 10 MB, validated via binary magic-byte signatures and SHA-256 checksums.
- Private storage abstraction supporting Cloudflare R2 (`@aws-sdk/client-s3`) or a local private storage adapter (`server/.private_storage/`) in development, with random UUID object keys.
- Authenticated streaming endpoints for inline preview (`GET /api/documents/:id/view`), download (`GET /api/documents/:id/download`), owner-scoped pagination/sorting (`GET /api/documents`), and deletion (`DELETE /api/documents/:id`).

### Phase 3 — Controlled Sharing, Revocation & Tamper-Evident Audit Logging
- Explicit sharing (`POST /api/documents/:id/share`) with registered TrustVault users using `VIEW_ONLY` or `VIEW_AND_DOWNLOAD` permissions.
- Recipient **Shared With Me** (`GET /api/documents/shared-with-me`) and owner **My Shared Documents** (`GET /api/documents/my-shares`) views, permission updates (`PATCH /api/documents/:id/share/:shareId`), and immediate revocation (`DELETE /api/documents/:id/share/:shareId`).
- Unified backend access control middleware (`authorizeDocumentAccess`) enforcing ownership, `VIEW_ONLY` download blocking, and immediate revocation across all routes.
- Tamper-evident `AuditLog` entries linked with monotonic sequence numbers, `previousHash`, and HMAC-SHA256 `entryHash`, plus admin-only verification (`GET /api/audit/verify`).

### Phase 4 — Audit Trail, Activity Monitoring & Security Verification
- Extended `AuditLog` schema (`eventId`, `result`, server-mapped `severity`, `recipient`) paired with an independent HMAC-signed `AuditCheckpoint` model to catch middle gaps, modified records, and trailing deletions.
- Security-denial auditing for blocked access/download attempts and privilege denials (`UNAUTHORIZED_ACCESS_ATTEMPT`, `UNAUTHORIZED_DOWNLOAD_ATTEMPT`, `PERMISSION_DENIED`), serialized concurrent writes, duplicate `eventId` rejection, and fail-safe rollback on audit persistence failure.
- Scoped read-only Audit Log API (`/api/audit-logs`, `/api/audit-logs/summary`, `/api/audit-logs/verify`, `/api/audit-logs/export`, `/api/audit-logs/:id`) with zero update/delete routes, period-over-period trends, and CSV formula-injection neutralization.
- Phase 4 Audit Log dashboard UI featuring real database metrics, time/category/user/search filters, Activity Timeline with Event Inspection modal, Security Overview integrity ring (`Not verified` until verified), Quick Actions, and `/docs/audit` architecture documentation.
- Security threat model and AI prompt engineering log documented in `THREATS.md` and `PROMPTS.md`.

## Project Structure

```text
trustvault/
  client/          # React + Vite + Tailwind CSS v4 frontend
  server/          # Express + Mongoose + Multer + S3/R2 backend
  .gitignore
  PROMPTS.md       # AI implementation & verification log
  README.md        # Project overview & setup guide
  THREATS.md       # Audit trail & security threat model
```

## Setup & Environment Variables

Copy `server/.env.example` to `server/.env` and configure:
- `MONGO_URI` — MongoDB Atlas connection string using database `trustvault`
- `SESSION_SECRET` — Long random secret for Express sessions
- `AUDIT_HMAC_SECRET` — Long random secret for HMAC-SHA256 audit hash chaining
- `CLIENT_ORIGIN` — Frontend origin (`http://localhost:5173` in local dev)
- Optional `R2_*` variables (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `R2_REGION=auto`) for Cloudflare R2 private storage

## Running Locally

```bash
# Backend (http://localhost:5000)
cd server
npm install
npm run dev

# Frontend (http://localhost:5173)
cd client
npm install
npm run dev
```

## Tests & Production Build

```bash
# Run Phase 1–4 backend security & integration tests (auth, documents, sharing, auditPhase4)
cd server
npm test

# Build frontend for production
cd client
npm run build
```
