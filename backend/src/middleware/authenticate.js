// Authentication middleware. The session stores only a user id; the current
// user record is loaded from PostgreSQL on every request so suspension takes
// effect immediately.

import { sendError } from '../utils/api-response.js';
import * as defaultUserRepository from '../repositories/user.repository.js';

export function createAuthenticate({ findUserById = defaultUserRepository.findById } = {}) {
  return async function authenticate(req, res, next) {
    const userId = req.session?.userId;

    if (!userId) {
      return sendError(res, { status: 401, code: 'UNAUTHENTICATED', message: 'Authentication required' });
    }

    try {
      const user = await findUserById(userId);

      if (!user) {
        req.session = null;
        return sendError(res, { status: 401, code: 'UNAUTHENTICATED', message: 'Authentication required' });
      }

      if (!user.is_active) {
        return sendError(res, { status: 403, code: 'ACCOUNT_SUSPENDED', message: 'This account is suspended' });
      }

      req.user = {
        id: user.user_id,
        name: user.name,
        email: user.email,
        role: user.role_name,
        isActive: user.is_active,
        created_at: user.created_at,
        updated_at: user.updated_at
      };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
