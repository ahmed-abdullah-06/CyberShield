import { sendSuccess } from '../utils/api-response.js';
import {
  validateAttemptId,
  validateQuizId,
  validateQuizListQuery,
  validateSubmission
} from '../validators/quiz.validators.js';

export function createQuizController({ quizService }) {
  return {
    async list(req, res) {
      const query = validateQuizListQuery(req.query);
      const result = await quizService.listPublishedQuizzes(query);
      return sendSuccess(res, {
        message: 'Published quizzes retrieved',
        data: { ...result, pagination: query }
      });
    },

    async get(req, res) {
      const quizId = validateQuizId(req.params.quizId);
      const quiz = await quizService.getPublishedQuiz(quizId);
      return sendSuccess(res, { message: 'Quiz retrieved', data: { quiz } });
    },

    async createAttempt(req, res) {
      const quizId = validateQuizId(req.params.quizId);
      const attempt = await quizService.createAttempt({ quizId, userId: req.user.id });
      return sendSuccess(res, { status: 201, message: 'Quiz attempt started', data: { attempt } });
    },

    async submit(req, res) {
      const attemptId = validateAttemptId(req.params.attemptId);
      const { answers } = validateSubmission(req.body);
      const result = await quizService.submitAttempt({ attemptId, userId: req.user.id, answers });
      return sendSuccess(res, { message: 'Quiz attempt submitted', data: { result } });
    },

    async history(req, res) {
      const query = validateQuizListQuery(req.query);
      const result = await quizService.listAttempts({ ...query, userId: req.user.id });
      return sendSuccess(res, {
        message: 'Quiz attempt history retrieved',
        data: { ...result, pagination: query }
      });
    },

    async getAttempt(req, res) {
      const attemptId = validateAttemptId(req.params.attemptId);
      const result = await quizService.getAttempt({ attemptId, userId: req.user.id });
      return sendSuccess(res, { message: 'Submitted quiz result retrieved', data: { result } });
    }
  };
}
