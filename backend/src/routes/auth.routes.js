import { Router } from 'express';
import { createAuthController } from '../controllers/auth.controller.js';
import { createAuthenticate } from '../middleware/authenticate.js';
import { asyncHandler } from '../middleware/validate.js';

export function createAuthRoutes({ authService, authenticate = createAuthenticate() }) {
  const router = Router();
  const controller = createAuthController({ authService });

  router.get('/csrf', controller.csrf);
  router.post('/register', asyncHandler(controller.register));
  router.post('/login', asyncHandler(controller.login));
  router.post('/logout', asyncHandler(controller.logout));
  router.get('/me', authenticate, controller.me);

  return router;
}
