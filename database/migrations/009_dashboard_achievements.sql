-- Migration 009: stable criteria for backend-awarded achievements.

ALTER TABLE achievements
  ADD COLUMN criteria_key TEXT UNIQUE;

INSERT INTO achievements (title, description, points, icon, criteria_key)
VALUES
  ('First Scan', 'Save your first URL analysis.', 5, 'scan', 'first_scan'),
  ('First Lesson Completed', 'Complete your first published lesson.', 10, 'lesson', 'first_lesson'),
  ('First Quiz Completed', 'Submit your first quiz attempt.', 10, 'quiz', 'first_quiz'),
  ('Phishing Basics Completed', 'Complete a lesson in the Phishing category.', 15, 'shield', 'phishing_basics'),
  ('Five Lessons Completed', 'Complete five different lessons.', 20, 'book', 'five_lessons'),
  ('Quiz Score Above 80%', 'Earn a score above 80% on a submitted quiz.', 15, 'award', 'quiz_score_above_80')
ON CONFLICT (title) DO UPDATE
SET criteria_key = COALESCE(achievements.criteria_key, EXCLUDED.criteria_key);
