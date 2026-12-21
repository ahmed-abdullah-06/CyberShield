import { sendSuccess } from '../utils/api-response.js';
import {
  validateOptionId,
  validateOptionInput,
  validateQuestionId,
  validateQuestionInput,
  validateQuizId,
  validateQuizInput,
  validateQuizListQuery
} from '../validators/quiz.validators.js';

export function createAdminQuizController({ quizService }) {
  return {
    async list(req, res) {
      const query = validateQuizListQuery(req.query);
      const result = await quizService.listAdminQuizzes(query);
      return sendSuccess(res, {
        message: 'Admin quizzes retrieved',
        data: { ...result, pagination: query }
      });
    },

    async get(req, res) {
      const quizId = validateQuizId(req.params.quizId);
      const quiz = await quizService.getAdminQuiz(quizId);
      return sendSuccess(res, { message: 'Admin quiz retrieved', data: { quiz } });
    },

    async create(req, res) {
      const data = validateQuizInput(req.body);
      const quiz = await quizService.createQuiz(data);
      return sendSuccess(res, { status: 201, message: 'Quiz created as a draft', data: { quiz } });
    },

    async update(req, res) {
      const quizId = validateQuizId(req.params.quizId);
      const data = validateQuizInput(req.body, { partial: true });
      const quiz = await quizService.updateQuiz({ quizId, data });
      return sendSuccess(res, { message: 'Quiz updated', data: { quiz } });
    },

    async remove(req, res) {
      const quizId = validateQuizId(req.params.quizId);
      await quizService.deleteQuiz(quizId);
      return sendSuccess(res, { message: 'Quiz deleted' });
    },

    async publish(req, res) {
      const quizId = validateQuizId(req.params.quizId);
      const quiz = await quizService.setQuizPublished({ quizId, isPublished: true });
      return sendSuccess(res, { message: 'Quiz published', data: { quiz } });
    },

    async unpublish(req, res) {
      const quizId = validateQuizId(req.params.quizId);
      const quiz = await quizService.setQuizPublished({ quizId, isPublished: false });
      return sendSuccess(res, { message: 'Quiz unpublished', data: { quiz } });
    },

    async createQuestion(req, res) {
      const quizId = validateQuizId(req.params.quizId);
      const data = validateQuestionInput(req.body);
      const question = await quizService.createQuestion({ quizId, data });
      return sendSuccess(res, { status: 201, message: 'Question created', data: { question } });
    },

    async updateQuestion(req, res) {
      const questionId = validateQuestionId(req.params.questionId);
      const data = validateQuestionInput(req.body, { partial: true });
      const question = await quizService.updateQuestion({ questionId, data });
      return sendSuccess(res, { message: 'Question updated', data: { question } });
    },

    async deleteQuestion(req, res) {
      const questionId = validateQuestionId(req.params.questionId);
      await quizService.deleteQuestion(questionId);
      return sendSuccess(res, { message: 'Question deleted' });
    },

    async createOption(req, res) {
      const questionId = validateQuestionId(req.params.questionId);
      const data = validateOptionInput(req.body);
      const option = await quizService.createOption({ questionId, data });
      return sendSuccess(res, { status: 201, message: 'Option created', data: { option } });
    },

    async updateOption(req, res) {
      const optionId = validateOptionId(req.params.optionId);
      const data = validateOptionInput(req.body, { partial: true });
      const option = await quizService.updateOption({ optionId, data });
      return sendSuccess(res, { message: 'Option updated', data: { option } });
    },

    async deleteOption(req, res) {
      const optionId = validateOptionId(req.params.optionId);
      await quizService.deleteOption(optionId);
      return sendSuccess(res, { message: 'Option deleted' });
    }
  };
}
