const rateLimit = require('express-rate-limit');

const isTestEnv = () => process.env.NODE_ENV === 'test';

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTestEnv() ? 1000 : 150),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests from this IP. Please try again in a few minutes.',
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTestEnv() ? 1000 : 25),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please wait 15 minutes before trying again.',
  },
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: () => (isTestEnv() ? 1000 : 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many document uploads from this IP. Please wait a few minutes before uploading again.',
  },
});

module.exports = { generalLimiter, authLimiter, uploadLimiter };
