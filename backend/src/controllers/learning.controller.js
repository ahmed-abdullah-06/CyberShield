import { sendSuccess } from '../utils/api-response.js';
import { validateLessonId, validateLessonListQuery } from '../validators/learning.validators.js';

export function createLearningController({ learningService }) {
  return {
    async listCategories(req, res) {
      const categories = await learningService.listCategories();
      return sendSuccess(res, { message: 'Learning categories retrieved', data: { categories } });
    },

    async listLessons(req, res) {
      const query = validateLessonListQuery(req.query);
      const result = await learningService.listLessons({ ...query, userId: req.user.id });
      return sendSuccess(res, {
        message: 'Published lessons retrieved',
        data: { ...result, pagination: { limit: query.limit, offset: query.offset } }
      });
    },

    async getLesson(req, res) {
      const lessonId = validateLessonId(req.params.lessonId);
      const lesson = await learningService.getLesson({ lessonId, userId: req.user.id });
      return sendSuccess(res, { message: 'Lesson retrieved', data: { lesson } });
    },

    async completeLesson(req, res) {
      const lessonId = validateLessonId(req.params.lessonId);
      const completion = await learningService.completeLesson({ lessonId, userId: req.user.id });
      return sendSuccess(res, {
        status: completion.alreadyCompleted ? 200 : 201,
        message: completion.alreadyCompleted ? 'Lesson was already completed' : 'Lesson marked complete',
        data: { completion }
      });
    },

    async progress(req, res) {
      const progress = await learningService.getProgress({ userId: req.user.id });
      return sendSuccess(res, { message: 'Learning progress retrieved', data: { progress } });
    }
  };
}
