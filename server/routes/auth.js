const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { ensureCsrfToken, rotateCsrfToken, verifyCsrf } = require('../middleware/csrf');
const { authLimiter } = require('../middleware/rateLimiters');
const { validateRegisterInput, validateLoginInput } = require('../utils/validators');
const {
  AUDIT_ACTIONS,
  AUDIT_RESULTS,
  extractRequestMetadata,
  recordAuditEvent,
} = require('../utils/auditLogger');

const router = express.Router();
const BCRYPT_SALT_ROUNDS = 12;

router.get('/csrf', (req, res, next) => {
  const csrfToken = ensureCsrfToken(req);
  req.session.save((err) => {
    if (err) {
      return next(err);
    }
    return res.status(200).json({ csrfToken });
  });
});

router.post('/register', authLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const validation = validateRegisterInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const { fullName, email, password } = validation.data;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await User.create({
      fullName,
      email,
      passwordHash,
      role: 'user',
    });

    await recordAuditEvent({
      actor: {
        userId: user._id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      action: AUDIT_ACTIONS.AUTH_REGISTER_SUCCESS,
      metadata: extractRequestMetadata(req),
    });

    return req.session.regenerate((regenErr) => {
      if (regenErr) {
        return next(regenErr);
      }

      req.session.userId = user._id.toString();
      const csrfToken = rotateCsrfToken(req);

      return req.session.save((saveErr) => {
        if (saveErr) {
          return next(saveErr);
        }
        return res.status(201).json({
          user: user.toSafeObject(),
          csrfToken,
        });
      });
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }
    return next(err);
  }
});

router.post('/login', authLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const validation = validateLoginInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const { email, password } = validation.data;
    const reqMeta = extractRequestMetadata(req);

    const user = await User.findOne({ email }).select('+passwordHash');
    const isPasswordValid = user
      ? await bcrypt.compare(password, user.passwordHash)
      : false;

    if (!user || !isPasswordValid) {
      await recordAuditEvent({
        actor: {
          userId: user ? user._id : null,
          email,
          fullName: user ? user.fullName : null,
          role: user ? user.role : 'anonymous',
        },
        action: AUDIT_ACTIONS.AUTH_LOGIN_FAILURE,
        result: AUDIT_RESULTS.FAILURE,
        metadata: {
          ...reqMeta,
          reason: user ? 'invalid_password' : 'user_not_found',
        },
      });

      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    await recordAuditEvent({
      actor: {
        userId: user._id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      action: AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS,
      metadata: reqMeta,
    });

    return req.session.regenerate((regenErr) => {
      if (regenErr) {
        return next(regenErr);
      }

      req.session.userId = user._id.toString();
      const csrfToken = rotateCsrfToken(req);

      return req.session.save((saveErr) => {
        if (saveErr) {
          return next(saveErr);
        }
        return res.status(200).json({
          user: user.toSafeObject(),
          csrfToken,
        });
      });
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.status(200).json({
    user: req.user.toSafeObject(),
  });
});

router.post('/logout', verifyCsrf, async (req, res, next) => {
  try {
    const userId = req.session?.userId || null;
    if (userId) {
      const user = await User.findById(userId).lean();
      await recordAuditEvent({
        actor: {
          userId,
          email: user?.email || null,
          fullName: user?.fullName || null,
          role: user?.role || 'user',
        },
        action: AUDIT_ACTIONS.AUTH_LOGOUT,
        metadata: extractRequestMetadata(req),
      });
    }

    const isProduction = process.env.NODE_ENV === 'production';

    return req.session.destroy((destroyErr) => {
      if (destroyErr) {
        return next(destroyErr);
      }

      res.clearCookie('trustvault.sid', {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        path: '/',
      });

      return res.status(200).json({
        message: 'Logged out successfully.',
      });
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

