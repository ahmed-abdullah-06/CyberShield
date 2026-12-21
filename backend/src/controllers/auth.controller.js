// Thin HTTP layer for authentication. Passwords and hashes stay in the service.

import { sendSuccess } from '../utils/api-response.js';
import { validateRegistration, validateLogin } from '../validators/auth.validators.js';
import { CSRF_COOKIE, newCsrfToken } from '../middleware/csrf.js';
import { env } from '../config/env.js';

function regenerate(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function save(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

function destroy(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
}

// Regenerating the session id prevents session fixation on login/register.
// The CSRF token is carried over so the browser cookie stays in sync.
async function establishSession(req, res, userId) {
  const carriedToken = req.session?.csrfToken;
  await regenerate(req);
  req.session.userId = userId;
  req.session.csrfToken = carriedToken || newCsrfToken();

  if (!carriedToken) {
    res.cookie(CSRF_COOKIE, req.session.csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      secure: env.cookieSecure,
      path: '/',
      maxAge: 2 * 60 * 60 * 1000
    });
  }
  await save(req);
}

export function createAuthController({ authService }) {
  return {
    csrf(req, res) {
      return sendSuccess(res, {
        message: 'CSRF token ready',
        data: { csrfToken: req.session.csrfToken }
      });
    },

    async register(req, res) {
      const input = validateRegistration(req.body);
      const user = await authService.register(input);
      await establishSession(req, res, user.user_id);
      return sendSuccess(res, {
        status: 201,
        message: 'Registration successful',
        data: { user }
      });
    },

    async login(req, res) {
      const input = validateLogin(req.body);
      const user = await authService.login(input);
      await establishSession(req, res, user.user_id);
      return sendSuccess(res, {
        message: 'Login successful',
        data: { user }
      });
    },

    async logout(req, res) {
      await destroy(req);
      res.clearCookie('cybershield.sid', { path: '/' });
      res.clearCookie('__Host-cybershield.sid', { path: '/' });
      res.clearCookie(CSRF_COOKIE, { path: '/' });
      return sendSuccess(res, { message: 'Logged out', data: {} });
    },

    me(req, res) {
      return sendSuccess(res, { message: 'Current user', data: { user: req.user } });
    }
  };
}
