# TrustVault

TrustVault is a secure enterprise-style document-sharing web application built with React, Tailwind CSS, Express.js, and MongoDB Atlas. It provides session-authenticated file uploads, owner-controlled permission sharing (`VIEW_ONLY` vs. `VIEW_AND_DOWNLOAD`), immediate access revocation, a tamper-evident HMAC-SHA256 audit trail, and an isolated Security Center test runner.

---

## Main Features

- **Phase 1 — Authentication & Brand UI:** Responsive landing experience (`Home`, `About`, `Features`, `Contact`, navbar `Sign In` / `Create Account`), `bcryptjs` password hashing (`12` rounds), MongoDB-backed `express-session` (`connect-mongo`), session regeneration on auth transitions, and session-bound CSRF protection (`X-CSRF-Token`).
- **Phase 2 — Private Document Management:** Upload PDF, PNG, JPG, and JPEG files up to `10 MB` validated via binary magic-byte signatures and SHA-256 checksums, stored under randomized UUID keys in Cloudflare R2 (or local private storage in dev) and streamed solely through authenticated endpoints.
- **Phase 3 — Controlled Sharing & Immediate Revocation:** Explicit recipient sharing with `VIEW_ONLY` (preview only, download blocked server-side) or `VIEW_AND_DOWNLOAD`, **Shared With Me** and **My Shared Documents** dashboards, live permission updates, and immediate revocation with stream termination and preserved sharing history.
- **Phase 4 — Tamper-Evident Audit Trail:** Extended `AuditLog` (`eventId`, `result`, server-mapped `severity`, `recipient`) chained with HMAC-SHA256 (`previousHash` → `entryHash`) and reconciled against `AuditCheckpoint`, plus scoped filtering, Event Inspection modal, safe formula-neutralized CSV export, `/docs/audit`, and admin-only chain verification.
- **Phase 5 — Security Center & Strict Data Authenticity:** Isolated sandbox security assessment runner (`G1`–`G5` hard gates + `SEC-01`–`SEC-09` checks), scan execution history, threat coverage matrix, on-demand Markdown report generation, and real-data-only empty/unverified states across all dashboard views.

---

## Technology Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, Axios, Lucide React
- **Backend:** Node.js, Express.js, Mongoose, `express-session`, `connect-mongo`, `bcryptjs`, Multer, Helmet, `express-rate-limit`, `@aws-sdk/client-s3`
- **Database:** MongoDB Atlas (`trustvault`)
- **Testing:** Node native test runner (`node --test`), Supertest, `mongodb-memory-server`

---

## Project Structure & Documentation

```text
trustvault/
  client/          # React + Vite + Tailwind CSS v4 frontend
  server/          # Express + Mongoose + Storage + Audit backend
  .gitignore       # Excludes .env files, node_modules, dist, .private_storage
  PROMPTS.md       # AI prompt, issue & verification log
  README.md        # Project overview, setup, and deployment guide
  THREATS.md       # Threat model, attack scenarios, mitigations & limitations
```

---

## Installation & Environment Variables

### 1. Backend (`server/.env`, copied from `server/.env.example`)
Never commit real secrets. Configure:
- `PORT` — Server port (`5000` local default; injected automatically by Render)
- `NODE_ENV` — `development` locally, `production` in production
- `MONGO_URI` — MongoDB Atlas connection string using database `trustvault`
- `SESSION_SECRET` — Long random string for session signing
- `AUDIT_HMAC_SECRET` — Long random string (`>= 16` chars, required in `production`) for HMAC-SHA256 audit chaining
- `CLIENT_ORIGIN` — Comma-separated exact allowed frontend origins (never `*` with credentials)
- `RENDER_EXTERNAL_URL` — Deployed backend origin (e.g. `https://<backend>.onrender.com`)
- `COOKIE_SAME_SITE` — Optional override (`lax` in local dev, `none` for cross-origin HTTPS production)
- **Cloudflare R2 (Required in `production` / Render):**
  `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `R2_REGION=auto`

### 2. Frontend (`client/.env.example`)
- `VITE_API_BASE_URL` — `/api` for local Vite proxy development; `https://<backend>.onrender.com/api` for deployed cross-origin builds

---

## Running Locally & Testing

```bash
# 1. Backend (http://localhost:5000)
cd server
npm install
npm run dev

# 2. Frontend (http://localhost:5173, proxies /api -> localhost:5000)
cd client
npm install
npm run dev

# 3. Run all automated backend security & integration test suites
cd server
npm test

# 4. Build frontend for production
cd client
npm run build
```

---

## Deployment Notes (Vercel + Render + MongoDB Atlas)

- **Backend (Render):** Set Root Directory to `server`, Start Command to `npm start`, Build Command to `npm install --include=dev` (if running Security Center sandbox locally, or pre-cache `mongod` / isolate scanning). Configure `NODE_ENV=production`, `MONGO_URI`, `SESSION_SECRET`, `AUDIT_HMAC_SECRET`, `CLIENT_ORIGIN`, `RENDER_EXTERNAL_URL`, and Cloudflare `R2_*` variables in Render's Environment tab.
- **Frontend (Vercel):** Set Root Directory to `client`, Build Command to `npm run build`, Output Directory to `dist`. [vercel.json](./client/vercel.json) handles SPA history fallback routing; configure `VITE_API_BASE_URL` to your Render `/api` endpoint.

See [THREATS.md](./THREATS.md) and [PROMPTS.md](./PROMPTS.md) for security threat analysis and AI implementation history.
