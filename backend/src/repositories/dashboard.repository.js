import { getPool } from '../config/database.js';

export function createDashboardRepository({ pool = getPool() } = {}) {
  return {
    async getUserMetrics(userId) {
      const { rows } = await pool.query(
        `SELECT
           (SELECT COUNT(*)::integer FROM url_scans WHERE user_id = $1) AS total_scans,
           (SELECT COUNT(*)::integer FROM url_scans
            WHERE user_id = $1 AND classification = 'high') AS high_risk_scans,
           (SELECT COUNT(*)::integer
            FROM lesson_progress lp
            JOIN lessons l ON l.lesson_id = lp.lesson_id
            WHERE lp.user_id = $1 AND lp.completed = TRUE AND l.is_published = TRUE
           ) AS completed_lessons,
           (SELECT COUNT(*)::integer FROM lessons WHERE is_published = TRUE) AS published_lessons,
           (SELECT COUNT(*)::integer FROM quiz_attempts
            WHERE user_id = $1 AND score IS NOT NULL) AS completed_quiz_attempts,
           (SELECT AVG(score)::numeric(5, 2) FROM quiz_attempts
            WHERE user_id = $1 AND score IS NOT NULL) AS average_quiz_score`,
        [userId]
      );
      return rows[0];
    },

    async getUserLearningProgress(userId) {
      const { rows } = await pool.query(
        `SELECT c.category_id, c.category_name,
                COUNT(l.lesson_id)::integer AS total_lessons,
                COUNT(lp.progress_id)::integer AS completed_lessons
         FROM categories c
         LEFT JOIN lessons l
           ON l.category_id = c.category_id AND l.is_published = TRUE
         LEFT JOIN lesson_progress lp
           ON lp.lesson_id = l.lesson_id AND lp.user_id = $1 AND lp.completed = TRUE
         GROUP BY c.category_id, c.category_name
         ORDER BY c.category_name ASC`,
        [userId]
      );
      return rows;
    },

    async listRecentScansForUser(userId, limit = 5) {
      const { rows } = await pool.query(
        `SELECT scan_id, hostname, risk_score, classification, created_at
         FROM url_scans
         WHERE user_id = $1
         ORDER BY created_at DESC, scan_id DESC
         LIMIT $2`,
        [userId, limit]
      );
      return rows;
    },

    async listRecentQuizAttemptsForUser(userId, limit = 5) {
      const { rows } = await pool.query(
        `SELECT attempt_id, quiz_id, quiz_snapshot->>'title' AS title, score,
                correct_answers, total_questions, completed_at
         FROM quiz_attempts
         WHERE user_id = $1 AND score IS NOT NULL
         ORDER BY completed_at DESC, attempt_id DESC
         LIMIT $2`,
        [userId, limit]
      );
      return rows;
    },

    async listAchievementsForUser(userId) {
      const { rows } = await pool.query(
        `SELECT a.achievement_id, a.title, a.description, a.points, a.icon, ua.earned_at
         FROM user_achievements ua
         JOIN achievements a ON a.achievement_id = ua.achievement_id
         WHERE ua.user_id = $1
         ORDER BY ua.earned_at DESC, a.title ASC`,
        [userId]
      );
      return rows;
    },

    async getAdminMetrics() {
      const { rows } = await pool.query(
        `SELECT
           (SELECT COUNT(*)::integer FROM users) AS total_users,
           (SELECT COUNT(*)::integer FROM users WHERE is_active = TRUE) AS active_users,
           (SELECT COUNT(*)::integer FROM url_scans) AS total_scans,
           (SELECT COUNT(*)::integer FROM url_scans WHERE classification = 'low') AS low_risk_scans,
           (SELECT COUNT(*)::integer FROM url_scans WHERE classification = 'medium') AS medium_risk_scans,
           (SELECT COUNT(*)::integer FROM url_scans WHERE classification = 'high') AS high_risk_scans,
           (SELECT COUNT(*)::integer FROM lessons WHERE is_published = TRUE) AS published_lessons,
           (SELECT COUNT(*)::integer FROM quizzes WHERE is_published = TRUE) AS published_quizzes,
           (SELECT COUNT(*)::integer FROM quiz_attempts WHERE score IS NOT NULL) AS completed_quiz_attempts,
           (SELECT COUNT(DISTINCT user_id)::integer FROM quiz_attempts
            WHERE score IS NOT NULL) AS quiz_participants,
           (SELECT AVG(score)::numeric(5, 2) FROM quiz_attempts
            WHERE score IS NOT NULL) AS average_quiz_score`
      );
      return rows[0];
    },

    async getAdminAnalytics() {
      const [indicators, providers] = await Promise.all([
        pool.query(
          `SELECT si.indicator_type, si.title, COUNT(*)::integer AS occurrence_count
           FROM scan_indicators si
           JOIN url_scans s ON s.scan_id = si.scan_id
           GROUP BY si.indicator_type, si.title
           ORDER BY occurrence_count DESC, si.indicator_type ASC
           LIMIT 10`
        ),
        pool.query(
          `SELECT provider,
                  COUNT(*)::integer AS total_checks,
                  COUNT(*) FILTER (WHERE result = 'malicious')::integer AS malicious_count,
                  COUNT(*) FILTER (WHERE result = 'no_match')::integer AS no_match_count,
                  COUNT(*) FILTER (WHERE result = 'unknown')::integer AS unknown_count,
                  COUNT(*) FILTER (WHERE result = 'error')::integer AS error_count,
                  MAX(checked_at) AS last_checked_at
           FROM threat_checks
           GROUP BY provider
           ORDER BY provider ASC`
        )
      ]);
      return {
        mostCommonIndicators: indicators.rows,
        providerOperationalStatus: providers.rows
      };
    }
  };
}
