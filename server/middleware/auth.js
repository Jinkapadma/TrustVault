const User = require('../models/User');
const { AUDIT_ACTIONS } = require('../models/AuditLog');
const { recordSecurityEventSafe } = require('../utils/auditLogger');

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

async function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    if (req.user) {
      await recordSecurityEventSafe({
        actor: {
          userId: req.user._id,
          email: req.user.email,
          fullName: req.user.fullName,
          role: req.user.role,
        },
        action: AUDIT_ACTIONS.PERMISSION_DENIED,
        req,
        metadata: {
          reason: 'admin_role_required',
          path: req.originalUrl || req.path,
          method: req.method,
        },
      });
    }
    return res.status(403).json({
      error: 'Administrator privileges are required for this action.',
    });
  }
  return next();
}

module.exports = { requireAuth, requireAdmin };
