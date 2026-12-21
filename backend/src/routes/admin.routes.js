import { Router } from 'express';
import { createAdminController } from '../controllers/admin.controller.js';
import { authorize } from '../middleware/authorize.js';
import { asyncHandler } from '../middleware/validate.js';

export function createAdminRoutes({ authenticate, userRepository }) {
  const router = Router();
  const controller = createAdminController({ userRepository });

  router.use(authenticate, authorize('admin'));

  router.get('/users', asyncHandler(controller.listUsers));
  router.patch('/users/:userId/status', asyncHandler(controller.setStatus));

  return router;
}
