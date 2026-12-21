// Blocks IDOR-style access: a normal user may only address their own id.
// Admins are allowed through, then role middleware still governs the action.

import { sendError } from '../utils/api-response.js';

export function requireOwnership(paramName = 'userId') {
  return function requireOwnershipOfRecord(req, res, next) {
    const requested = String(req.params[paramName] ?? '');
    const current = String(req.user?.id ?? '');

    if (req.user?.role === 'admin' || (current && requested === current)) {
      return next();
    }

    return sendError(res, {
      status: 403,
      code: 'FORBIDDEN',
      message: 'You can only access your own records'
    });
  };
}
