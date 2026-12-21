import { Router } from 'express';
import { createAdminController } from '../controllers/admin.controller.js';
import { createAdminLearningController } from '../controllers/admin-learning.controller.js';
import { authorize } from '../middleware/authorize.js';
import { asyncHandler } from '../middleware/validate.js';

export function createAdminRoutes({ authenticate, userRepository, learningService }) {
  const router = Router();
  const controller = createAdminController({ userRepository });
  const learningController = createAdminLearningController({ learningService });

  router.use(authenticate, authorize('admin'));

  router.get('/users', asyncHandler(controller.listUsers));
  router.patch('/users/:userId/status', asyncHandler(controller.setStatus));

  router.get('/categories', asyncHandler(learningController.listCategories));
  router.post('/categories', asyncHandler(learningController.createCategory));
  router.get('/categories/:categoryId', asyncHandler(learningController.getCategory));
  router.patch('/categories/:categoryId', asyncHandler(learningController.updateCategory));
  router.delete('/categories/:categoryId', asyncHandler(learningController.deleteCategory));
  router.get('/lessons', asyncHandler(learningController.listLessons));
  router.post('/lessons', asyncHandler(learningController.createLesson));
  router.get('/lessons/:lessonId', asyncHandler(learningController.getLesson));
  router.patch('/lessons/:lessonId', asyncHandler(learningController.updateLesson));
  router.patch('/lessons/:lessonId/publish', asyncHandler(learningController.publishLesson));
  router.patch('/lessons/:lessonId/unpublish', asyncHandler(learningController.unpublishLesson));
  router.delete('/lessons/:lessonId', asyncHandler(learningController.deleteLesson));

  return router;
}
