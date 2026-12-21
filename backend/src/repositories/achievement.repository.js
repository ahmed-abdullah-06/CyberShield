import { getPool } from '../config/database.js';

export function createAchievementRepository({ pool = getPool() } = {}) {
  return {
    async awardEligibleForUser(userId) {
      const { rows } = await pool.query(
        `INSERT INTO user_achievements (user_id, achievement_id)
         SELECT $1, a.achievement_id
         FROM achievements a
         WHERE CASE a.criteria_key
           WHEN 'first_scan' THEN EXISTS (
             SELECT 1 FROM url_scans s WHERE s.user_id = $1
           )
           WHEN 'first_lesson' THEN EXISTS (
             SELECT 1 FROM lesson_progress lp
             WHERE lp.user_id = $1 AND lp.completed = TRUE
           )
           WHEN 'first_quiz' THEN EXISTS (
             SELECT 1 FROM quiz_attempts qa
             WHERE qa.user_id = $1 AND qa.score IS NOT NULL
           )
           WHEN 'phishing_basics' THEN EXISTS (
             SELECT 1
             FROM lesson_progress lp
             JOIN lessons l ON l.lesson_id = lp.lesson_id
             JOIN categories c ON c.category_id = l.category_id
             WHERE lp.user_id = $1 AND lp.completed = TRUE
               AND lower(c.category_name) = 'phishing'
           )
           WHEN 'five_lessons' THEN (
             SELECT COUNT(DISTINCT lp.lesson_id) >= 5
             FROM lesson_progress lp
             WHERE lp.user_id = $1 AND lp.completed = TRUE
           )
           WHEN 'quiz_score_above_80' THEN EXISTS (
             SELECT 1 FROM quiz_attempts qa
             WHERE qa.user_id = $1 AND qa.score > 80
           )
           ELSE FALSE
         END
         ON CONFLICT (user_id, achievement_id) DO NOTHING
         RETURNING achievement_id`,
        [userId]
      );
      return rows.map((row) => row.achievement_id);
    }
  };
}
