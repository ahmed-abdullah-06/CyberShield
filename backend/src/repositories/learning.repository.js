import { getPool } from '../config/database.js';
import { AppError } from '../utils/app-error.js';

const LESSON_COLUMNS = `
  l.lesson_id, l.category_id, c.category_name, l.title, l.description,
  l.content, l.difficulty, l.estimated_minutes, l.is_published,
  l.created_at, l.updated_at
`;
const LESSON_LIST_COLUMNS = `
  l.lesson_id, l.category_id, c.category_name, l.title, l.description,
  l.difficulty, l.estimated_minutes, l.is_published,
  l.created_at, l.updated_at
`;

function categoryConflict(error) {
  if (error?.code === '23505') {
    throw new AppError('A category with this name already exists', 409, 'CATEGORY_EXISTS');
  }
  throw error;
}

function invalidCategory(error) {
  if (error?.code === '23503') {
    throw new AppError('The selected category does not exist', 400, 'INVALID_CATEGORY');
  }
  throw error;
}

export function createLearningRepository({ pool = getPool() } = {}) {
  return {
    async listCategories() {
      const { rows } = await pool.query(
        `SELECT c.category_id, c.category_name, c.description,
                COUNT(l.lesson_id)::integer AS lesson_count
         FROM categories c
         JOIN lessons l ON l.category_id = c.category_id AND l.is_published = TRUE
         GROUP BY c.category_id
         ORDER BY c.category_name ASC`
      );
      return rows;
    },

    async listPublishedLessons({ userId, categoryId, limit, offset }) {
      const count = await pool.query(
        `SELECT COUNT(*)::integer AS total_count
         FROM lessons l
         WHERE l.is_published = TRUE
           AND ($1::integer IS NULL OR l.category_id = $1)`,
        [categoryId]
      );
      const { rows } = await pool.query(
        `SELECT ${LESSON_LIST_COLUMNS}, COALESCE(lp.completed, FALSE) AS completed,
                lp.completed_at
         FROM lessons l
         JOIN categories c ON c.category_id = l.category_id
         LEFT JOIN lesson_progress lp
           ON lp.lesson_id = l.lesson_id AND lp.user_id = $1
         WHERE l.is_published = TRUE
           AND ($2::integer IS NULL OR l.category_id = $2)
         ORDER BY c.category_name ASC, l.title ASC
         LIMIT $3 OFFSET $4`,
        [userId, categoryId, limit, offset]
      );
      return { lessons: rows, total: Number(count.rows[0]?.total_count || 0) };
    },

    async findPublishedLessonForUser(lessonId, userId) {
      const { rows } = await pool.query(
        `SELECT ${LESSON_COLUMNS}, COALESCE(lp.completed, FALSE) AS completed,
                lp.completed_at
         FROM lessons l
         JOIN categories c ON c.category_id = l.category_id
         LEFT JOIN lesson_progress lp
           ON lp.lesson_id = l.lesson_id AND lp.user_id = $2
         WHERE l.lesson_id = $1 AND l.is_published = TRUE`,
        [lessonId, userId]
      );
      return rows[0] || null;
    },

    async completePublishedLesson(lessonId, userId) {
      const inserted = await pool.query(
        `INSERT INTO lesson_progress (user_id, lesson_id)
         SELECT $1, l.lesson_id
         FROM lessons l
         WHERE l.lesson_id = $2 AND l.is_published = TRUE
         ON CONFLICT (user_id, lesson_id) DO NOTHING
         RETURNING completed_at`,
        [userId, lessonId]
      );
      if (inserted.rows[0]) {
        return { ...inserted.rows[0], created: true };
      }

      const existing = await pool.query(
        `SELECT lp.completed_at
         FROM lesson_progress lp
         JOIN lessons l ON l.lesson_id = lp.lesson_id
         WHERE lp.user_id = $1 AND lp.lesson_id = $2 AND l.is_published = TRUE`,
        [userId, lessonId]
      );
      return existing.rows[0] ? { ...existing.rows[0], created: false } : null;
    },

    async getProgressForUser(userId) {
      const { rows } = await pool.query(
        `SELECT c.category_id, c.category_name,
                COUNT(l.lesson_id)::integer AS total_lessons,
                COUNT(lp.progress_id)::integer AS completed_lessons
         FROM categories c
         LEFT JOIN lessons l
           ON l.category_id = c.category_id AND l.is_published = TRUE
         LEFT JOIN lesson_progress lp
           ON lp.lesson_id = l.lesson_id AND lp.user_id = $1 AND lp.completed = TRUE
         GROUP BY c.category_id
         ORDER BY c.category_name ASC`,
        [userId]
      );
      return rows;
    },

    async listAdminCategories() {
      const { rows } = await pool.query(
        `SELECT c.category_id, c.category_name, c.description,
                COUNT(l.lesson_id)::integer AS lesson_count
         FROM categories c
         LEFT JOIN lessons l ON l.category_id = c.category_id
         GROUP BY c.category_id
         ORDER BY c.category_name ASC`
      );
      return rows;
    },

    async findAdminCategory(categoryId) {
      const { rows } = await pool.query(
        `SELECT c.category_id, c.category_name, c.description,
                COUNT(l.lesson_id)::integer AS lesson_count
         FROM categories c
         LEFT JOIN lessons l ON l.category_id = c.category_id
         WHERE c.category_id = $1
         GROUP BY c.category_id`,
        [categoryId]
      );
      return rows[0] || null;
    },

    async createCategory(data) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO categories (category_name, description)
           VALUES ($1, $2)
           RETURNING category_id, category_name, description`,
          [data.categoryName, data.description]
        );
        return rows[0] || null;
      } catch (error) {
        categoryConflict(error);
      }
    },

    async updateCategory(categoryId, data) {
      const columns = { categoryName: 'category_name', description: 'description' };
      const entries = Object.entries(data);
      const values = entries.map(([, value]) => value);
      const assignments = entries.map(([key], index) => `${columns[key]} = $${index + 1}`);
      values.push(categoryId);
      try {
        const { rows } = await pool.query(
          `UPDATE categories SET ${assignments.join(', ')}
           WHERE category_id = $${values.length}
           RETURNING category_id, category_name, description`,
          values
        );
        return rows[0] || null;
      } catch (error) {
        categoryConflict(error);
      }
    },

    async deleteCategory(categoryId) {
      const { rows } = await pool.query(
        `DELETE FROM categories c
         WHERE c.category_id = $1
           AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.category_id = c.category_id)
         RETURNING c.category_id`,
        [categoryId]
      );
      if (rows[0]) return rows[0];

      const existing = await pool.query('SELECT 1 FROM categories WHERE category_id = $1', [categoryId]);
      if (existing.rowCount) {
        throw new AppError('Category cannot be deleted while it contains lessons', 409, 'CATEGORY_IN_USE');
      }
      return null;
    },

    async listAdminLessons({ categoryId, limit, offset }) {
      const count = await pool.query(
        `SELECT COUNT(*)::integer AS total_count
         FROM lessons l
         WHERE ($1::integer IS NULL OR l.category_id = $1)`,
        [categoryId]
      );
      const { rows } = await pool.query(
        `SELECT ${LESSON_LIST_COLUMNS}
         FROM lessons l
         JOIN categories c ON c.category_id = l.category_id
         WHERE ($1::integer IS NULL OR l.category_id = $1)
         ORDER BY l.updated_at DESC, l.title ASC
         LIMIT $2 OFFSET $3`,
        [categoryId, limit, offset]
      );
      return { lessons: rows, total: Number(count.rows[0]?.total_count || 0) };
    },

    async findAdminLesson(lessonId) {
      const { rows } = await pool.query(
        `SELECT ${LESSON_COLUMNS}
         FROM lessons l
         JOIN categories c ON c.category_id = l.category_id
         WHERE l.lesson_id = $1`,
        [lessonId]
      );
      return rows[0] || null;
    },

    async createLesson(data) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO lessons (
             category_id, title, description, content, difficulty, estimated_minutes
           ) VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING lesson_id`,
          [data.categoryId, data.title, data.description, data.content, data.difficulty, data.estimatedMinutes]
        );
        return rows[0] ? this.findAdminLesson(rows[0].lesson_id) : null;
      } catch (error) {
        invalidCategory(error);
      }
    },

    async updateLesson(lessonId, data) {
      const columns = {
        categoryId: 'category_id',
        title: 'title',
        description: 'description',
        content: 'content',
        difficulty: 'difficulty',
        estimatedMinutes: 'estimated_minutes'
      };
      const entries = Object.entries(data);
      const values = entries.map(([, value]) => value);
      const assignments = entries.map(([key], index) => `${columns[key]} = $${index + 1}`);
      assignments.push('updated_at = now()');
      values.push(lessonId);
      try {
        const updated = await pool.query(
          `UPDATE lessons SET ${assignments.join(', ')}
           WHERE lesson_id = $${values.length}
           RETURNING lesson_id`,
          values
        );
        return updated.rows[0] ? this.findAdminLesson(lessonId) : null;
      } catch (error) {
        invalidCategory(error);
      }
    },

    async setLessonPublished(lessonId, isPublished) {
      const { rows } = await pool.query(
        `UPDATE lessons SET is_published = $1, updated_at = now()
         WHERE lesson_id = $2
         RETURNING lesson_id`,
        [isPublished, lessonId]
      );
      return rows[0] ? this.findAdminLesson(lessonId) : null;
    },

    async deleteLesson(lessonId) {
      const { rows } = await pool.query(
        'DELETE FROM lessons WHERE lesson_id = $1 RETURNING lesson_id',
        [lessonId]
      );
      return rows[0] || null;
    }
  };
}
