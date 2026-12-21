import { Router } from 'express';
import { createQuizController } from '../controllers/quiz.controller.js';
import { asyncHandler } from '../middleware/validate.js';

export function createQuizRoutes({ authenticate, quizService }) {
  const router = Router();
  const controller = createQuizController({ quizService });

  router.get('/quizzes', authenticate, asyncHandler(controller.list));
  router.get('/quizzes/:quizId', authenticate, asyncHandler(controller.get));
  router.post('/quizzes/:quizId/attempts', authenticate, asyncHandler(controller.createAttempt));
  router.post('/quiz-attempts/:attemptId/submit', authenticate, asyncHandler(controller.submit));
  router.get('/quiz-attempts', authenticate, asyncHandler(controller.history));
  router.get('/quiz-attempts/:attemptId', authenticate, asyncHandler(controller.getAttempt));

  return router;
}
