import { Router } from 'express';
import { createLearningController } from '../controllers/learning.controller.js';
import { asyncHandler } from '../middleware/validate.js';

export function createLearningRoutes({ authenticate, learningService }) {
  const router = Router();
  const controller = createLearningController({ learningService });

  router.get('/categories', authenticate, asyncHandler(controller.listCategories));
  router.get('/lessons', authenticate, asyncHandler(controller.listLessons));
  router.get('/lessons/:lessonId', authenticate, asyncHandler(controller.getLesson));
  router.post('/lessons/:lessonId/complete', authenticate, asyncHandler(controller.completeLesson));
  router.get('/learning/progress', authenticate, asyncHandler(controller.progress));

  return router;
}
