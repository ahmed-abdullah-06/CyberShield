-- Migration 004: quizzes, questions, options, attempts, and answers.
-- The "option belongs to question" and "question belongs to quiz" rules are
-- enforced by backend validation on submission (see spec section 7.2).

CREATE TABLE quizzes (
  quiz_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  description TEXT,
  difficulty TEXT NOT NULL DEFAULT 'beginner'
    CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  passing_score NUMERIC(5, 2) CHECK (passing_score BETWEEN 0 AND 100),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE questions (
  question_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES quizzes(quiz_id) ON DELETE CASCADE,
  question_text TEXT NOT NULL CHECK (length(question_text) BETWEEN 1 AND 1000),
  explanation TEXT,
  points INTEGER NOT NULL DEFAULT 1 CHECK (points BETWEEN 1 AND 100),
  display_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_questions_quiz_order ON questions (quiz_id, display_order);

CREATE TABLE options (
  option_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES questions(question_id) ON DELETE CASCADE,
  option_text TEXT NOT NULL CHECK (length(option_text) BETWEEN 1 AND 500),
  is_correct BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_options_question_id ON options (question_id);

CREATE TABLE quiz_attempts (
  attempt_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  quiz_id UUID NOT NULL REFERENCES quizzes(quiz_id) ON DELETE RESTRICT,
  score NUMERIC(5, 2) CHECK (score BETWEEN 0 AND 100),
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  correct_answers INTEGER NOT NULL DEFAULT 0 CHECK (correct_answers >= 0),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_quiz_attempts_user_completed ON quiz_attempts (user_id, completed_at DESC);
CREATE INDEX idx_quiz_attempts_quiz_id ON quiz_attempts (quiz_id);

CREATE TABLE quiz_answers (
  answer_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES quiz_attempts(attempt_id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(question_id) ON DELETE RESTRICT,
  selected_option_id UUID REFERENCES options(option_id) ON DELETE SET NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (attempt_id, question_id)
);

CREATE INDEX idx_quiz_answers_attempt_id ON quiz_answers (attempt_id);
CREATE INDEX idx_quiz_answers_question_id ON quiz_answers (question_id);
