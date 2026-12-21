-- Preserve the exact quiz content used for each attempt so later edits do not
-- change historical results. Correct answers remain server-side in this JSON.
ALTER TABLE quiz_attempts
  ADD COLUMN started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN quiz_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ALTER COLUMN completed_at DROP NOT NULL,
  ALTER COLUMN completed_at DROP DEFAULT;

ALTER TABLE quiz_answers
  ADD COLUMN selected_option_snapshot JSONB;

UPDATE quiz_attempts a
SET quiz_snapshot = jsonb_build_object(
  'quizId', z.quiz_id,
  'title', z.title,
  'description', z.description,
  'difficulty', z.difficulty,
  'passingScore', z.passing_score,
  'questions', COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'questionId', q.question_id,
        'questionText', q.question_text,
        'explanation', q.explanation,
        'points', q.points,
        'displayOrder', q.display_order,
        'options', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'optionId', o.option_id,
            'optionText', o.option_text,
            'isCorrect', o.is_correct
          ))
          FROM options o
          WHERE o.question_id = q.question_id
        ), '[]'::jsonb)
      )
      ORDER BY q.display_order ASC, q.question_id ASC
    )
    FROM questions q
    WHERE q.quiz_id = z.quiz_id
  ), '[]'::jsonb)
)
FROM quizzes z
WHERE a.quiz_id = z.quiz_id
  AND a.quiz_snapshot = '{}'::jsonb;

UPDATE quiz_answers a
SET selected_option_snapshot = jsonb_build_object(
  'optionId', o.option_id,
  'optionText', o.option_text
)
FROM options o
WHERE a.selected_option_id = o.option_id
  AND a.selected_option_snapshot IS NULL;
