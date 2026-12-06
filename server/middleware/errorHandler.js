function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Endpoint not found.' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err && err.message === 'CORS origin not allowed') {
    return res.status(403).json({ error: 'Cross-origin request denied.' });
  }

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }

  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[TrustVault API Error]', err?.message || 'Unexpected error');
  }

  const statusCode = Number.isInteger(err?.statusCode) ? err.statusCode : 500;
  const publicMessage =
    statusCode >= 500
      ? 'An internal server error occurred. Please try again later.'
      : err.message || 'Request could not be processed.';

  return res.status(statusCode).json({ error: publicMessage });
}

module.exports = { notFoundHandler, errorHandler };

