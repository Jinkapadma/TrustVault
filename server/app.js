const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const cors = require('cors');
const { createSessionMiddleware } = require('./config/session');
const { createStorageService } = require('./services/storageService');
const { generalLimiter } = require('./middleware/rateLimiters');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const auditRoutes = require('./routes/audit');
const auditLogsRoutes = require('./routes/auditLogs');
const securityCenterRoutes = require('./routes/securityCenter');
const { createDocumentsRouter } = require('./routes/documents');

function parseAllowedOrigins(rawOrigin, extraOrigins = []) {
  const combined = []
    .concat(rawOrigin ? rawOrigin.split(',') : ['http://localhost:5173'])
    .concat(extraOrigins);

  const normalized = combined
    .map((origin) => String(origin || '').trim().replace(/\/+$/, ''))
    .filter((origin) => origin && origin !== '*');

  return [...new Set(normalized)];
}

function createApp(options = {}) {
  const app = express();
  const isHttpsHosted =
    process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  const isProduction =
    options.isProduction !== undefined ? options.isProduction : isHttpsHosted;

  if (isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      frameguard: { action: 'sameorigin' },
      crossOriginResourcePolicy: {
        policy: isProduction ? 'cross-origin' : 'same-origin',
      },
    })
  );

  const renderVercelOrigins =
    !options.clientOrigin && process.env.RENDER === 'true'
      ? [
          'https://client-jinkapadma.vercel.app',
          'https://client-lovat-eta-50.vercel.app',
        ]
      : [];

  const allowedOrigins = parseAllowedOrigins(
    options.clientOrigin || process.env.CLIENT_ORIGIN,
    [process.env.RENDER_EXTERNAL_URL, ...renderVercelOrigins]
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        const cleanOrigin = origin.trim().replace(/\/+$/, '');
        if (allowedOrigins.includes(cleanOrigin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS origin not allowed'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use('/api', generalLimiter);

  app.use(
    createSessionMiddleware({
      mongoUrl: options.mongoUrl || process.env.MONGO_URI,
      client: options.mongoClient,
      secret: options.sessionSecret || process.env.SESSION_SECRET,
      isProduction,
    })
  );

  const storageService =
    options.storageService ||
    createStorageService({
      mongooseConnection: options.mongooseConnection || mongoose.connection,
      localBaseDir: options.localStorageDir,
    });

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/audit-logs', auditLogsRoutes);
  app.use('/api/security', securityCenterRoutes);
  app.use('/api/documents', createDocumentsRouter(storageService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
