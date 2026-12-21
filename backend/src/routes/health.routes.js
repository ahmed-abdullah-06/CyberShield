import { Router } from 'express';

// Router factory keeps the controller injectable for tests.
export function createHealthRoutes(controller) {
  const router = Router();
  router.get('/', controller);
  return router;
}
