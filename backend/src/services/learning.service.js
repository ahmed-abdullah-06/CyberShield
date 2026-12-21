import { AppError } from '../utils/app-error.js';
import { createLearningRepository } from '../repositories/learning.repository.js';

function categoryFromRow(row) {
  return {
    categoryId: row.category_id ?? row.categoryId,
    categoryName: row.category_name ?? row.categoryName,
    description: row.description ?? null,
    lessonCount: Number(row.lesson_count ?? row.lessonCount ?? 0)
  };
}

function lessonFromRow(row) {
  const lesson = {
    lessonId: row.lesson_id ?? row.lessonId,
    categoryId: row.category_id ?? row.categoryId,
    categoryName: row.category_name ?? row.categoryName,
    title: row.title,
    description: row.description ?? null,
    difficulty: row.difficulty,
    estimatedMinutes: Number(row.estimated_minutes ?? row.estimatedMinutes),
    isPublished: Boolean(row.is_published ?? row.isPublished),
    completed: Boolean(row.completed),
    completedAt: row.completed_at ?? row.completedAt ?? null,
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt
  };
  if (row.content !== undefined) {
    lesson.content = row.content;
  }
  return lesson;
}

function requireRow(row, kind) {
  if (!row) {
    const lesson = kind === 'lesson';
    throw new AppError(`${lesson ? 'Lesson' : 'Category'} not found`, 404, lesson ? 'LESSON_NOT_FOUND' : 'CATEGORY_NOT_FOUND');
  }
  return row;
}

export function createLearningService({ learningRepository = createLearningRepository() } = {}) {
  return {
    async listCategories() {
      const categories = await learningRepository.listCategories();
      return categories.map(categoryFromRow);
    },

    async listLessons(options) {
      const result = await learningRepository.listPublishedLessons(options);
      return {
        lessons: result.lessons.map(lessonFromRow),
        total: Number(result.total)
      };
    },

    async getLesson({ lessonId, userId }) {
      return lessonFromRow(requireRow(
        await learningRepository.findPublishedLessonForUser(lessonId, userId),
        'lesson'
      ));
    },

    async completeLesson({ lessonId, userId }) {
      const result = await learningRepository.completePublishedLesson(lessonId, userId);
      if (!result) {
        throw new AppError('Lesson not found', 404, 'LESSON_NOT_FOUND');
      }
      return {
        lessonId,
        completed: true,
        completedAt: result.completed_at ?? result.completedAt,
        alreadyCompleted: !result.created
      };
    },

    async getProgress({ userId }) {
      const categories = (await learningRepository.getProgressForUser(userId)).map((row) => ({
        categoryId: row.category_id ?? row.categoryId,
        categoryName: row.category_name ?? row.categoryName,
        totalLessons: Number(row.total_lessons ?? row.totalLessons ?? 0),
        completedLessons: Number(row.completed_lessons ?? row.completedLessons ?? 0)
      }));
      const totalLessons = categories.reduce((total, category) => total + category.totalLessons, 0);
      const completedLessons = categories.reduce((total, category) => total + category.completedLessons, 0);
      return {
        completedLessons,
        totalLessons,
        percentage: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
        categories
      };
    },

    async listAdminCategories() {
      return (await learningRepository.listAdminCategories()).map(categoryFromRow);
    },

    async getAdminCategory(categoryId) {
      return categoryFromRow(requireRow(await learningRepository.findAdminCategory(categoryId), 'category'));
    },

    async createCategory(data) {
      return categoryFromRow(requireRow(await learningRepository.createCategory(data), 'category'));
    },

    async updateCategory({ categoryId, data }) {
      return categoryFromRow(requireRow(await learningRepository.updateCategory(categoryId, data), 'category'));
    },

    async deleteCategory(categoryId) {
      return requireRow(await learningRepository.deleteCategory(categoryId), 'category');
    },

    async listAdminLessons(options) {
      const result = await learningRepository.listAdminLessons(options);
      return { lessons: result.lessons.map(lessonFromRow), total: Number(result.total) };
    },

    async getAdminLesson(lessonId) {
      return lessonFromRow(requireRow(await learningRepository.findAdminLesson(lessonId), 'lesson'));
    },

    async createLesson(data) {
      return lessonFromRow(requireRow(await learningRepository.createLesson(data), 'lesson'));
    },

    async updateLesson({ lessonId, data }) {
      return lessonFromRow(requireRow(await learningRepository.updateLesson(lessonId, data), 'lesson'));
    },

    async publishLesson({ lessonId, isPublished }) {
      return lessonFromRow(requireRow(await learningRepository.setLessonPublished(lessonId, isPublished), 'lesson'));
    },

    async deleteLesson(lessonId) {
      return requireRow(await learningRepository.deleteLesson(lessonId), 'lesson');
    }
  };
}
