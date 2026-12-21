import { Router } from 'express';
import { createScanController } from '../controllers/scan.controller.js';
import { asyncHandler } from '../middleware/validate.js';

export function createScanRoutes({ authenticate, scanService }) {
  const router = Router();
  const controller = createScanController({ scanService });

  router.use(authenticate);
  router.get('/', asyncHandler(controller.list));
  router.post('/', asyncHandler(controller.create));
  router.get('/:scanId', asyncHandler(controller.getReport));

  return router;
}
