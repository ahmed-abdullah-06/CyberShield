// CSRF protection without a deprecated third-party package.
// A random token is stored in the server-side session and mirrored in a
// JavaScript-readable cookie. State-changing requests must repeat it in a header.

import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { sendError } from '../utils/api-response.js';

export const CSRF_COOKIE = 'XSRF-TOKEN';
export const CSRF_HEADER = 'x-csrf-token';

const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function newCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function ensureCsrfToken(req, res, next) {
  if (req.session && !req.session.csrfToken) {
    req.session.csrfToken = newCsrfToken();
  }

  if (req.session?.csrfToken) {
    res.cookie(CSRF_COOKIE, req.session.csrfToken, {
      httpOnly: false, // the frontend must be able to read it
      sameSite: 'lax',
      secure: env.cookieSecure,
      path: '/',
      maxAge: 2 * 60 * 60 * 1000
    });
  }
  next();
}

export function csrfProtection(req, res, next) {
  if (!STATE_CHANGING.has(req.method)) {
    return next();
  }

  const expected = req.session?.csrfToken;
  const supplied = req.get(CSRF_HEADER);

  if (!expected || !supplied || supplied.length !== expected.length) {
    return sendError(res, { status: 403, code: 'CSRF_FAILED', message: 'Invalid or missing CSRF token' });
  }

  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  if (!crypto.timingSafeEqual(a, b)) {
    return sendError(res, { status: 403, code: 'CSRF_FAILED', message: 'Invalid or missing CSRF token' });
  }

  return next();
}
