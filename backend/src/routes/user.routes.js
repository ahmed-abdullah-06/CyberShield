import { Router } from 'express';
import { createUserController } from '../controllers/user.controller.js';
import { requireOwnership } from '../middleware/ownership.js';
import { asyncHandler } from '../middleware/validate.js';

export function createUserRoutes({ authenticate, userRepository }) {
  const router = Router();
  const controller = createUserController({ userRepository });

  // /me is equivalent to /users/:id but never trusts a client-supplied id.
  router.get('/me/profile', authenticate, asyncHandler(controller.getProfile));
  router.patch('/me/profile', authenticate, asyncHandler(controller.updateProfile));
  router.get('/:userId', authenticate, requireOwnership('userId'), asyncHandler(controller.getUserById));

  return router;
}
