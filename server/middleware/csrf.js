const crypto = require('crypto');

function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function ensureCsrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = generateCsrfToken();
  }
  return req.session.csrfToken;
}

function rotateCsrfToken(req) {
  req.session.csrfToken = generateCsrfToken();
  return req.session.csrfToken;
}

function verifyCsrf(req, res, next) {
  const sessionToken = req.session?.csrfToken;
  const requestToken = req.get('x-csrf-token');

  if (typeof sessionToken !== 'string' || typeof requestToken !== 'string') {
    return res.status(403).json({
      error: 'Invalid or missing CSRF token. Please refresh the page and try again.',
    });
  }

  const sessionBuf = Buffer.from(sessionToken, 'utf8');
  const requestBuf = Buffer.from(requestToken, 'utf8');

  if (sessionBuf.length === 0 || sessionBuf.length !== requestBuf.length) {
    return res.status(403).json({
      error: 'Invalid or missing CSRF token. Please refresh the page and try again.',
    });
  }

  if (!crypto.timingSafeEqual(sessionBuf, requestBuf)) {
    return res.status(403).json({
      error: 'Invalid or missing CSRF token. Please refresh the page and try again.',
    });
  }

  return next();
}

module.exports = {
  ensureCsrfToken,
  rotateCsrfToken,
  verifyCsrf,
};

