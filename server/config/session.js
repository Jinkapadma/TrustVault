const session = require('express-session');
const MongoStore = require('connect-mongo');

function createSessionMiddleware({ mongoUrl, client, secret, isProduction }) {
  const sessionSecret = secret || process.env.SESSION_SECRET;
  if (!sessionSecret || sessionSecret === 'replace_with_a_long_random_secret') {
    throw new Error('SESSION_SECRET must be set to a strong random value');
  }

  const storeOptions = client
    ? { client, dbName: 'trustvault', collectionName: 'sessions' }
    : { mongoUrl, dbName: 'trustvault', collectionName: 'sessions' };

  return session({
    name: 'trustvault.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    store: MongoStore.create({
      ...storeOptions,
      ttl: 24 * 60 * 60,
      autoRemove: 'native',
      touchAfter: 24 * 3600,
    }),
    cookie: {
      httpOnly: true,
      secure: Boolean(isProduction),
      // Cross-site frontend (Vercel) -> backend (Render) over HTTPS requires SameSite=None;
      // local same-origin Vite proxy development uses SameSite=Lax over HTTP.
      sameSite:
        ['none', 'lax', 'strict'].includes(String(process.env.COOKIE_SAME_SITE || '').toLowerCase())
          ? String(process.env.COOKIE_SAME_SITE).toLowerCase()
          : isProduction
          ? 'none'
          : 'lax',
      maxAge: 24 * 60 * 60 * 1000,
      path: '/',
    },
  });
}

module.exports = { createSessionMiddleware };

