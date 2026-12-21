import { createDashboardRepository } from '../repositories/dashboard.repository.js';
import { createAchievementService } from './achievement.service.js';

function number(value) {
  return Number(value || 0);
}

function percentage(value, total) {
  return total ? Math.round((value / total) * 10000) / 100 : 0;
}

export function calculateAwarenessScore({
  averageQuizScore,
  lessonCompletionPercentage,
  completedQuizAttempts
}) {
  if (!completedQuizAttempts) {
    return { score: null, state: 'not_enough_activity' };
  }

  const quizScore = Math.min(100, Math.max(0, number(averageQuizScore)));
  const lessonScore = Math.min(100, Math.max(0, number(lessonCompletionPercentage)));
  return {
    score: Math.round((0.7 * quizScore + 0.3 * lessonScore) * 100) / 100,
    state: 'available'
  };
}

function metricView(row) {
  const completedLessons = number(row.completed_lessons);
  const publishedLessons = number(row.published_lessons);
  const completedQuizAttempts = number(row.completed_quiz_attempts);
  const averageQuizScore = row.average_quiz_score === null
    ? null
    : Number(row.average_quiz_score);
  const lessonCompletionPercentage = percentage(completedLessons, publishedLessons);
  const awareness = calculateAwarenessScore({
    averageQuizScore,
    lessonCompletionPercentage,
    completedQuizAttempts
  });

  return {
    totalScans: number(row.total_scans),
    highRiskScans: number(row.high_risk_scans),
    completedLessons,
    publishedLessons,
    lessonCompletionPercentage,
    completedQuizAttempts,
    averageQuizScore,
    awarenessScore: awareness.score,
    awarenessState: awareness.state
  };
}

function progressView(rows) {
  const categories = rows.map((row) => ({
    categoryId: row.category_id,
    categoryName: row.category_name,
    totalLessons: number(row.total_lessons),
    completedLessons: number(row.completed_lessons)
  }));
  const totalLessons = categories.reduce((total, category) => total + category.totalLessons, 0);
  const completedLessons = categories.reduce((total, category) => total + category.completedLessons, 0);
  return {
    totalLessons,
    completedLessons,
    percentage: percentage(completedLessons, totalLessons),
    categories
  };
}

function recentScanView(row) {
  return {
    scanId: row.scan_id,
    hostname: row.hostname,
    riskScore: row.risk_score,
    classification: row.classification,
    createdAt: row.created_at
  };
}

function recentAttemptView(row) {
  return {
    attemptId: row.attempt_id,
    quizId: row.quiz_id,
    title: row.title,
    score: Number(row.score),
    correctAnswers: row.correct_answers,
    totalQuestions: row.total_questions,
    completedAt: row.completed_at
  };
}

function adminMetricsView(row) {
  return {
    totalUsers: number(row.total_users),
    activeUsers: number(row.active_users),
    totalScans: number(row.total_scans),
    riskDistribution: {
      low: number(row.low_risk_scans),
      medium: number(row.medium_risk_scans),
      high: number(row.high_risk_scans)
    },
    publishedLessons: number(row.published_lessons),
    publishedQuizzes: number(row.published_quizzes),
    quizParticipation: {
      completedAttempts: number(row.completed_quiz_attempts),
      participants: number(row.quiz_participants),
      averageScore: row.average_quiz_score === null ? null : Number(row.average_quiz_score)
    }
  };
}

export function createDashboardService({
  dashboardRepository = createDashboardRepository(),
  achievementService = createAchievementService()
} = {}) {
  return {
    async getUserSummary({ userId }) {
      await achievementService.awardEligible({ userId });
      const [metrics, learningProgress, achievements] = await Promise.all([
        dashboardRepository.getUserMetrics(userId),
        dashboardRepository.getUserLearningProgress(userId),
        dashboardRepository.listAchievementsForUser(userId)
      ]);
      const summary = metricView(metrics);
      return {
        metrics: summary,
        learningProgress: progressView(learningProgress),
        achievements: achievements.map((row) => ({
          achievementId: row.achievement_id,
          title: row.title,
          description: row.description,
          points: row.points,
          icon: row.icon,
          earnedAt: row.earned_at
        }))
      };
    },

    async getUserActivity({ userId }) {
      const [scans, attempts] = await Promise.all([
        dashboardRepository.listRecentScansForUser(userId),
        dashboardRepository.listRecentQuizAttemptsForUser(userId)
      ]);
      return {
        recentScans: scans.map(recentScanView),
        recentQuizAttempts: attempts.map(recentAttemptView)
      };
    },

    async getAdminDashboard() {
      return adminMetricsView(await dashboardRepository.getAdminMetrics());
    },

    async getAdminAnalytics() {
      return dashboardRepository.getAdminAnalytics();
    }
  };
}
