import { Router } from 'express';
import { createAdminController } from '../controllers/admin.controller.js';
import { createAdminLearningController } from '../controllers/admin-learning.controller.js';
import { createAdminQuizController } from '../controllers/admin-quiz.controller.js';
import { createDashboardController } from '../controllers/dashboard.controller.js';
import { authorize } from '../middleware/authorize.js';
import { asyncHandler } from '../middleware/validate.js';

export function createAdminRoutes({ authenticate, userRepository, learningService, quizService, dashboardService }) {
  const router = Router();
  const controller = createAdminController({ userRepository });
  const learningController = createAdminLearningController({ learningService });
  const quizController = createAdminQuizController({ quizService });
  const dashboardController = createDashboardController({ dashboardService });

  router.use(authenticate, authorize('admin'));

  router.get('/users', asyncHandler(controller.listUsers));
  router.patch('/users/:userId/status', asyncHandler(controller.setStatus));
  router.get('/dashboard', asyncHandler(dashboardController.adminDashboard));
  router.get('/analytics', asyncHandler(dashboardController.adminAnalytics));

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

  router.get('/quizzes', asyncHandler(quizController.list));
  router.post('/quizzes', asyncHandler(quizController.create));
  router.get('/quizzes/:quizId', asyncHandler(quizController.get));
  router.patch('/quizzes/:quizId', asyncHandler(quizController.update));
  router.patch('/quizzes/:quizId/publish', asyncHandler(quizController.publish));
  router.patch('/quizzes/:quizId/unpublish', asyncHandler(quizController.unpublish));
  router.delete('/quizzes/:quizId', asyncHandler(quizController.remove));
  router.post('/quizzes/:quizId/questions', asyncHandler(quizController.createQuestion));
  router.patch('/questions/:questionId', asyncHandler(quizController.updateQuestion));
  router.delete('/questions/:questionId', asyncHandler(quizController.deleteQuestion));
  router.post('/questions/:questionId/options', asyncHandler(quizController.createOption));
  router.patch('/options/:optionId', asyncHandler(quizController.updateOption));
  router.delete('/options/:optionId', asyncHandler(quizController.deleteOption));

  return router;
}
