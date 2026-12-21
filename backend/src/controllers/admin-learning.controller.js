import { sendSuccess } from '../utils/api-response.js';
import { validateCategoryId, validateCategoryInput, validateAdminLessonListQuery, validateLessonId, validateLessonInput } from '../validators/learning.validators.js';

export function createAdminLearningController({ learningService }) {
  return {
    async listCategories(req, res) {
      const categories = await learningService.listAdminCategories();
      return sendSuccess(res, { message: 'Admin categories retrieved', data: { categories } });
    },

    async getCategory(req, res) {
      const categoryId = validateCategoryId(req.params.categoryId);
      const category = await learningService.getAdminCategory(categoryId);
      return sendSuccess(res, { message: 'Admin category retrieved', data: { category } });
    },

    async createCategory(req, res) {
      const data = validateCategoryInput(req.body);
      const category = await learningService.createCategory(data);
      return sendSuccess(res, { status: 201, message: 'Category created', data: { category } });
    },

    async updateCategory(req, res) {
      const categoryId = validateCategoryId(req.params.categoryId);
      const data = validateCategoryInput(req.body, { partial: true });
      const category = await learningService.updateCategory({ categoryId, data });
      return sendSuccess(res, { message: 'Category updated', data: { category } });
    },

    async deleteCategory(req, res) {
      const categoryId = validateCategoryId(req.params.categoryId);
      await learningService.deleteCategory(categoryId);
      return sendSuccess(res, { message: 'Category deleted' });
    },

    async listLessons(req, res) {
      const query = validateAdminLessonListQuery(req.query);
      const result = await learningService.listAdminLessons(query);
      return sendSuccess(res, {
        message: 'Admin lessons retrieved',
        data: { ...result, pagination: { limit: query.limit, offset: query.offset } }
      });
    },

    async getLesson(req, res) {
      const lessonId = validateLessonId(req.params.lessonId);
      const lesson = await learningService.getAdminLesson(lessonId);
      return sendSuccess(res, { message: 'Admin lesson retrieved', data: { lesson } });
    },

    async createLesson(req, res) {
      const data = validateLessonInput(req.body);
      const lesson = await learningService.createLesson(data);
      return sendSuccess(res, { status: 201, message: 'Lesson created as a draft', data: { lesson } });
    },

    async updateLesson(req, res) {
      const lessonId = validateLessonId(req.params.lessonId);
      const data = validateLessonInput(req.body, { partial: true });
      const lesson = await learningService.updateLesson({ lessonId, data });
      return sendSuccess(res, { message: 'Lesson updated', data: { lesson } });
    },

    async publishLesson(req, res) {
      const lessonId = validateLessonId(req.params.lessonId);
      const lesson = await learningService.publishLesson({ lessonId, isPublished: true });
      return sendSuccess(res, { message: 'Lesson published', data: { lesson } });
    },

    async unpublishLesson(req, res) {
      const lessonId = validateLessonId(req.params.lessonId);
      const lesson = await learningService.publishLesson({ lessonId, isPublished: false });
      return sendSuccess(res, { message: 'Lesson unpublished', data: { lesson } });
    },

    async deleteLesson(req, res) {
      const lessonId = validateLessonId(req.params.lessonId);
      await learningService.deleteLesson(lessonId);
      return sendSuccess(res, { message: 'Lesson deleted' });
    }
  };
}
