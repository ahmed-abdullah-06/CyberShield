// Role checks happen on the backend, never only in the UI.

import { sendError } from '../utils/api-response.js';

export function authorize(...allowedRoles) {
  return function authorizeRole(req, res, next) {
    if (!req.user) {
      return sendError(res, { status: 401, code: 'UNAUTHENTICATED', message: 'Authentication required' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(res, { status: 403, code: 'FORBIDDEN', message: 'You do not have permission for this action' });
    }
    return next();
  };
}
