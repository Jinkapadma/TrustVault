const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { createSessionMiddleware } = require('./config/session');
const { generalLimiter } = require('./middleware/rateLimiters');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');

function parseAllowedOrigins(rawOrigin) {
  if (!rawOrigin) {
    return ['http://localhost:5173'];
  }
  return rawOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin && origin !== '*');
}

function createApp(options = {}) {
  const app = express();
  const isProduction =
    options.isProduction !== undefined
      ? options.isProduction
      : process.env.NODE_ENV === 'production';

  if (isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(helmet());

  const allowedOrigins = parseAllowedOrigins(
    options.clientOrigin || process.env.CLIENT_ORIGIN
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS origin not allowed'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'OPTIONS'],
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

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };

