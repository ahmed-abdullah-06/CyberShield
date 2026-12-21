import { Router } from 'express';
import { createDashboardController } from '../controllers/dashboard.controller.js';
import { asyncHandler } from '../middleware/validate.js';

export function createDashboardRoutes({ authenticate, dashboardService }) {
  const router = Router();
  const controller = createDashboardController({ dashboardService });

  router.use(authenticate);
  router.get('/summary', asyncHandler(controller.summary));
  router.get('/activity', asyncHandler(controller.activity));

  return router;
}
