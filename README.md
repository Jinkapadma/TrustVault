# TrustVault — Phase 1

TrustVault is a secure document-sharing web application. Phase 1 establishes the enterprise authentication interface, session-based authentication backed by MongoDB, CSRF protection, security hardening, and immutable authentication audit logging.

## Project Structure

```text
trustvault/
  client/
    src/
      components/
      pages/
      services/
      App.jsx
      main.jsx
      index.css
    index.html
    package.json
    vite.config.js
  server/
    config/
    middleware/
    models/
    routes/
    tests/
    utils/
    .env.example
    app.js
    package.json
    server.js
  .gitignore
  README.md
```

## Setup & Configuration

1. Configure `server/.env` (never commit `.env` files):
   - Copy values from `server/.env.example` if needed.
   - Set `MONGO_URI` to your MongoDB Atlas connection string using database name `trustvault` and your newly rotated password.
   - Set `SESSION_SECRET` to a long random secret.

## Running Locally

### Backend (`http://localhost:5000`)

```bash
cd server
npm install
npm run dev
```

### Frontend (`http://localhost:5173`)

```bash
cd client
npm install
npm run dev
```

The Vite dev server proxies `/api` requests to `http://localhost:5000` so cookies remain same-origin during local development.

## Automated Tests & Production Build

```bash
# Backend authentication & security tests (isolated in-memory MongoDB)
cd server
npm test

# Frontend production build
cd client
npm run build
```

