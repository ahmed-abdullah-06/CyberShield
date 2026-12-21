// Server-managed sessions stored in PostgreSQL via connect-pg-simple.
// The browser only receives an opaque session id in an HttpOnly cookie.

import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { env } from './env.js';
import { getPool } from './database.js';

const PgSessionStore = connectPgSimple(session);

export function createSessionMiddleware({ store, secret = env.sessionSecret, pool = getPool() } = {}) {
  const sessionStore = store || new PgSessionStore({
    pool,
    tableName: 'sessions',
    createTableIfMissing: false,
    pruneSessionInterval: 60 * 60
  });

  return session({
    name: env.cookieSecure ? '__Host-cybershield.sid' : 'cybershield.sid',
    secret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.cookieSecure,
      path: '/',
      maxAge: 2 * 60 * 60 * 1000
    }
  });
}
