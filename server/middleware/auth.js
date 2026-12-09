const User = require('../models/User');

async function requireAuth(req, res, next) {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(401).json({ error: 'Session is no longer valid.' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Administrator privileges are required for this action.',
    });
  }
  return next();
}

module.exports = { requireAuth, requireAdmin };
