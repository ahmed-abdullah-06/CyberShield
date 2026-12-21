import { getPool } from '../config/database.js';
import { AppError } from '../utils/app-error.js';

const QUIZ_COLUMNS = `
  quiz_id, title, description, difficulty, passing_score, is_published,
  created_at, updated_at
`;
const QUESTION_FIELDS = {
  questionText: 'question_text',
  explanation: 'explanation',
  points: 'points',
  displayOrder: 'display_order'
};
const QUIZ_FIELDS = {
  title: 'title',
  description: 'description',
  difficulty: 'difficulty',
  passingScore: 'passing_score'
};

function quizFromRow(row) {
  return {
    quizId: row.quiz_id,
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    passingScore: row.passing_score === null ? null : Number(row.passing_score),
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function questionFromRow(row) {
  return {
    questionId: row.question_id,
    questionText: row.question_text,
    explanation: row.explanation,
    points: row.points,
    displayOrder: row.display_order,
    options: []
  };
}

function optionFromRow(row, includeCorrect = true) {
  const option = { optionId: row.option_id, optionText: row.option_text };
  if (includeCorrect) option.isCorrect = Boolean(row.is_correct);
  return option;
}

function snapshotFromRow(row, questions) {
  return {
    quizId: row.quiz_id,
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    passingScore: row.passing_score === null ? null : Number(row.passing_score),
    questions
  };
}

function parseSnapshot(value) {
  if (typeof value === 'string') return JSON.parse(value);
  return value;
}

function quizNotReady(message) {
  throw new AppError(message, 409, 'QUIZ_NOT_READY');
}

function questionNotFound() {
  throw new AppError('Question not found', 404, 'QUESTION_NOT_FOUND');
}

function optionNotFound() {
  throw new AppError('Option not found', 404, 'OPTION_NOT_FOUND');
}

async function transaction(pool, work, begin = 'BEGIN') {
  const client = await pool.connect();
  let started = false;
  try {
    await client.query(begin);
    started = true;
    const result = await work(client);
    await client.query('COMMIT');
    started = false;
    return result;
  } catch (error) {
    if (started) await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function lockQuizForQuestion(client, questionId) {
  const { rows } = await client.query(
    `SELECT q.quiz_id
     FROM questions q
     JOIN quizzes z ON z.quiz_id = q.quiz_id
     WHERE q.question_id = $1
     FOR UPDATE OF z`,
    [questionId]
  );
  return rows[0]?.quiz_id ?? null;
}

export function createQuizRepository({ pool = getPool() } = {}) {
  async function findAdminQuiz(quizId) {
    const { rows } = await pool.query(
      `SELECT ${QUIZ_COLUMNS}
       FROM quizzes WHERE quiz_id = $1`,
      [quizId]
    );
    if (!rows[0]) return null;
    const quiz = quizFromRow(rows[0]);
    const questions = await pool.query(
      `SELECT question_id, question_text, explanation, points, display_order
       FROM questions WHERE quiz_id = $1
       ORDER BY display_order ASC, question_id ASC`,
      [quizId]
    );
    quiz.questions = questions.rows.map(questionFromRow);
    if (quiz.questions.length) {
      const options = await pool.query(
        `SELECT o.option_id, o.question_id, o.option_text, o.is_correct
         FROM options o
         JOIN questions q ON q.question_id = o.question_id
         WHERE q.quiz_id = $1
         ORDER BY o.option_id`,
        [quizId]
      );
      const byQuestion = new Map(quiz.questions.map((question) => [question.questionId, question]));
      for (const row of options.rows) {
        byQuestion.get(row.question_id).options.push(optionFromRow(row));
      }
    }
    return quiz;
  }

  return {
    async listPublishedQuizzes({ limit, offset }) {
      const count = await pool.query(
        'SELECT COUNT(*)::integer AS total_count FROM quizzes WHERE is_published = TRUE'
      );
      const { rows } = await pool.query(
        `SELECT ${QUIZ_COLUMNS},
                (SELECT COUNT(*)::integer FROM questions q WHERE q.quiz_id = z.quiz_id) AS question_count
         FROM quizzes z
         WHERE z.is_published = TRUE
         ORDER BY z.title ASC, z.quiz_id ASC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      );
      return {
        quizzes: rows.map((row) => ({ ...quizFromRow(row), questionCount: Number(row.question_count) })),
        total: Number(count.rows[0]?.total_count || 0)
      };
    },

    async findPublishedQuiz(quizId) {
      const { rows } = await pool.query(
        `SELECT ${QUIZ_COLUMNS}
         FROM quizzes WHERE quiz_id = $1 AND is_published = TRUE`,
        [quizId]
      );
      if (!rows[0]) return null;
      const quiz = quizFromRow(rows[0]);
      const questionRows = await pool.query(
        `SELECT question_id, question_text, points, display_order
         FROM questions WHERE quiz_id = $1
         ORDER BY display_order ASC, question_id ASC`,
        [quizId]
      );
      quiz.questions = questionRows.rows.map((row) => ({
        questionId: row.question_id,
        questionText: row.question_text,
        points: row.points,
        displayOrder: row.display_order,
        options: []
      }));
      if (quiz.questions.length) {
        const options = await pool.query(
          `SELECT o.option_id, o.question_id, o.option_text
           FROM options o
           JOIN questions q ON q.question_id = o.question_id
           WHERE q.quiz_id = $1
           ORDER BY o.option_id`,
          [quizId]
        );
        const byQuestion = new Map(quiz.questions.map((question) => [question.questionId, question]));
        for (const row of options.rows) {
          byQuestion.get(row.question_id).options.push(optionFromRow(row, false));
        }
      }
      quiz.questionCount = quiz.questions.length;
      return quiz;
    },

    async createAttempt({ quizId, userId }) {
      return transaction(pool, async (client) => {
        const quizResult = await client.query(
          `SELECT quiz_id, title, description, difficulty, passing_score
           FROM quizzes WHERE quiz_id = $1 AND is_published = TRUE
           FOR SHARE`,
          [quizId]
        );
        const quiz = quizResult.rows[0];
        if (!quiz) return null;

        const questionsResult = await client.query(
          `SELECT question_id, question_text, explanation, points, display_order
           FROM questions WHERE quiz_id = $1
           ORDER BY display_order ASC, question_id ASC
           FOR SHARE`,
          [quizId]
        );
        const questions = questionsResult.rows.map(questionFromRow);
        if (!questions.length) quizNotReady('This quiz has no available questions');

        const questionIds = questions.map((question) => question.questionId);
        const optionsResult = await client.query(
          `SELECT option_id, question_id, option_text, is_correct
           FROM options WHERE question_id = ANY($1::uuid[])
           ORDER BY option_id
           FOR SHARE`,
          [questionIds]
        );
        const byQuestion = new Map(questions.map((question) => [question.questionId, question]));
        for (const row of optionsResult.rows) {
          byQuestion.get(row.question_id).options.push(optionFromRow(row));
        }
        for (const question of questions) {
          if (question.options.length < 2 || question.options.length > 12 ||
              question.options.filter((option) => option.isCorrect).length !== 1) {
            quizNotReady('This quiz contains an incomplete question');
          }
        }

        const snapshot = snapshotFromRow(quiz, questions);
        const inserted = await client.query(
          `INSERT INTO quiz_attempts (
             user_id, quiz_id, score, total_questions, correct_answers, quiz_snapshot
           ) VALUES ($1, $2, NULL, $3, 0, $4::jsonb)
           RETURNING attempt_id, started_at`,
          [userId, quizId, questions.length, JSON.stringify(snapshot)]
        );
        return {
          attemptId: inserted.rows[0].attempt_id,
          userId,
          quizId,
          quizSnapshot: snapshot,
          startedAt: inserted.rows[0].started_at
        };
      }, 'BEGIN ISOLATION LEVEL REPEATABLE READ');
    },

    async submitAttempt({ attemptId, userId, answers }) {
      return transaction(pool, async (client) => {
        const attemptResult = await client.query(
          `SELECT attempt_id, user_id, quiz_id, score, total_questions, quiz_snapshot
           FROM quiz_attempts
           WHERE attempt_id = $1 AND user_id = $2
           FOR UPDATE`,
          [attemptId, userId]
        );
        const attempt = attemptResult.rows[0];
        if (!attempt) return null;
        if (attempt.score !== null) {
          throw new AppError('This attempt has already been submitted', 409, 'ATTEMPT_ALREADY_SUBMITTED');
        }

        const snapshot = parseSnapshot(attempt.quiz_snapshot);
        const questions = snapshot?.questions;
        if (!Array.isArray(questions) || !questions.length) {
          throw new AppError('Quiz attempt snapshot is unavailable', 409, 'ATTEMPT_SNAPSHOT_UNAVAILABLE');
        }
        const seenQuestions = new Set();
        const selections = [];
        for (const answer of answers) {
          if (seenQuestions.has(answer.questionId)) {
            throw new AppError('Only one answer is allowed per question', 400, 'DUPLICATE_QUESTION_ANSWER');
          }
          seenQuestions.add(answer.questionId);
          const question = questions.find((item) => item.questionId === answer.questionId);
          if (!question) {
            throw new AppError('Submitted question does not belong to this quiz', 400, 'QUESTION_NOT_IN_QUIZ');
          }
          const option = question.options.find((item) => item.optionId === answer.selectedOptionId);
          if (!option) {
            throw new AppError('Selected option does not belong to the submitted question', 400, 'OPTION_NOT_IN_QUESTION');
          }
          selections.push({ question, option });
        }
        if (selections.length !== questions.length || questions.some((question) => !seenQuestions.has(question.questionId))) {
          throw new AppError('Answer every question exactly once before submitting', 400, 'INCOMPLETE_ANSWERS');
        }

        const selectedOptionIds = selections.map(({ option }) => option.optionId);
        const existingOptions = await client.query(
          'SELECT option_id FROM options WHERE option_id = ANY($1::uuid[])',
          [selectedOptionIds]
        );
        const existingOptionIds = new Set(existingOptions.rows.map((row) => row.option_id));
        const answerRows = [];
        let earnedPoints = 0;
        const totalPoints = questions.reduce((total, question) => total + question.points, 0);

        for (const { question, option } of selections) {
          const isCorrect = option.isCorrect === true;
          if (isCorrect) earnedPoints += question.points;
          const selectedSnapshot = { optionId: option.optionId, optionText: option.optionText };
          await client.query(
            `INSERT INTO quiz_answers (
               attempt_id, question_id, selected_option_id, is_correct, selected_option_snapshot
             ) VALUES ($1, $2, $3, $4, $5::jsonb)`,
            [
              attemptId,
              question.questionId,
              existingOptionIds.has(option.optionId) ? option.optionId : null,
              isCorrect,
              JSON.stringify(selectedSnapshot)
            ]
          );
          answerRows.push({
            questionId: question.questionId,
            selectedOptionSnapshot: selectedSnapshot,
            isCorrect
          });
        }

        const score = Math.round((earnedPoints / totalPoints) * 10000) / 100;
        const updated = await client.query(
          `UPDATE quiz_attempts
           SET score = $1, correct_answers = $2, completed_at = now()
           WHERE attempt_id = $3 AND user_id = $4 AND score IS NULL
           RETURNING completed_at`,
          [score, answerRows.filter((answer) => answer.isCorrect).length, attemptId, userId]
        );
        return {
          attemptId,
          quizSnapshot: snapshot,
          score,
          correctAnswers: answerRows.filter((answer) => answer.isCorrect).length,
          totalQuestions: questions.length,
          completedAt: updated.rows[0].completed_at,
          answers: answerRows
        };
      });
    },

    async listUserAttempts({ userId, limit, offset }) {
      const count = await pool.query(
        'SELECT COUNT(*)::integer AS total_count FROM quiz_attempts WHERE user_id = $1 AND score IS NOT NULL',
        [userId]
      );
      const { rows } = await pool.query(
        `SELECT attempt_id, quiz_id, quiz_snapshot->>'title' AS title, score,
                total_questions, correct_answers, started_at, completed_at
         FROM quiz_attempts
         WHERE user_id = $1 AND score IS NOT NULL
         ORDER BY completed_at DESC, attempt_id DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );
      return {
        attempts: rows.map((row) => ({
          attemptId: row.attempt_id,
          quizId: row.quiz_id,
          title: row.title,
          score: Number(row.score),
          totalQuestions: row.total_questions,
          correctAnswers: row.correct_answers,
          startedAt: row.started_at,
          completedAt: row.completed_at
        })),
        total: Number(count.rows[0]?.total_count || 0)
      };
    },

    async findUserAttempt(attemptId, userId) {
      const { rows } = await pool.query(
        `SELECT attempt_id, quiz_id, score, total_questions, correct_answers,
                quiz_snapshot, completed_at
         FROM quiz_attempts
         WHERE attempt_id = $1 AND user_id = $2 AND score IS NOT NULL`,
        [attemptId, userId]
      );
      if (!rows[0]) return null;
      const attempt = rows[0];
      const answerRows = await pool.query(
        `SELECT question_id, selected_option_id, selected_option_snapshot, is_correct
         FROM quiz_answers WHERE attempt_id = $1`,
        [attemptId]
      );
      return {
        attemptId: attempt.attempt_id,
        quizId: attempt.quiz_id,
        quizSnapshot: parseSnapshot(attempt.quiz_snapshot),
        score: Number(attempt.score),
        totalQuestions: attempt.total_questions,
        correctAnswers: attempt.correct_answers,
        completedAt: attempt.completed_at,
        answers: answerRows.rows.map((row) => ({
          questionId: row.question_id,
          selectedOptionId: row.selected_option_id,
          selectedOptionSnapshot: row.selected_option_snapshot,
          isCorrect: row.is_correct
        }))
      };
    },

    async listAdminQuizzes({ limit, offset }) {
      const count = await pool.query('SELECT COUNT(*)::integer AS total_count FROM quizzes');
      const { rows } = await pool.query(
        `SELECT z.*,
                (SELECT COUNT(*)::integer FROM questions q WHERE q.quiz_id = z.quiz_id) AS question_count
         FROM quizzes z
         ORDER BY z.updated_at DESC, z.title ASC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      );
      return {
        quizzes: rows.map((row) => ({ ...quizFromRow(row), questionCount: Number(row.question_count) })),
        total: Number(count.rows[0]?.total_count || 0)
      };
    },

    findAdminQuiz,

    async createQuiz(data) {
      const { rows } = await pool.query(
        `INSERT INTO quizzes (title, description, difficulty, passing_score)
         VALUES ($1, $2, $3, $4)
         RETURNING ${QUIZ_COLUMNS}`,
        [data.title, data.description, data.difficulty, data.passingScore]
      );
      return { ...quizFromRow(rows[0]), questions: [] };
    },

    async updateQuiz(quizId, data) {
      const entries = Object.entries(data);
      const values = entries.map(([, value]) => value);
      const assignments = entries.map(([key], index) => `${QUIZ_FIELDS[key]} = $${index + 1}`);
      assignments.push('updated_at = now()');
      values.push(quizId);
      const { rows } = await pool.query(
        `UPDATE quizzes SET ${assignments.join(', ')}
         WHERE quiz_id = $${values.length}
         RETURNING quiz_id`,
        values
      );
      return rows[0] ? findAdminQuiz(quizId) : null;
    },

    async deleteQuiz(quizId) {
      try {
        const { rows } = await pool.query(
          'DELETE FROM quizzes WHERE quiz_id = $1 RETURNING quiz_id',
          [quizId]
        );
        return rows[0] || null;
      } catch (error) {
        if (error?.code === '23503') {
          throw new AppError('A quiz with saved attempts cannot be deleted', 409, 'QUIZ_HAS_ATTEMPTS');
        }
        throw error;
      }
    },

    async setQuizPublished(quizId, isPublished) {
      const updated = await transaction(pool, async (client) => {
        const quiz = await client.query(
          'SELECT quiz_id FROM quizzes WHERE quiz_id = $1 FOR UPDATE',
          [quizId]
        );
        if (!quiz.rows[0]) return null;
        if (isPublished) {
          const questionResult = await client.query(
            `SELECT q.question_id, COUNT(o.option_id)::integer AS option_count,
                    (COUNT(o.option_id) FILTER (WHERE o.is_correct))::integer AS correct_count
             FROM questions q
             LEFT JOIN options o ON o.question_id = q.question_id
             WHERE q.quiz_id = $1
             GROUP BY q.question_id`,
            [quizId]
          );
          if (!questionResult.rows.length ||
              questionResult.rows.length > 100 ||
              questionResult.rows.some((row) =>
                row.option_count < 2 || row.option_count > 12 || row.correct_count !== 1)) {
            quizNotReady('A publishable quiz needs 1 to 100 questions, each with at least two options and exactly one correct answer');
          }
        }
        const result = await client.query(
          `UPDATE quizzes SET is_published = $1, updated_at = now()
           WHERE quiz_id = $2 RETURNING quiz_id`,
          [isPublished, quizId]
        );
        return result.rows[0] || null;
      });
      return updated ? findAdminQuiz(quizId) : null;
    },

    async createQuestion(quizId, data) {
      const question = await transaction(pool, async (client) => {
        const quiz = await client.query(
          'SELECT quiz_id FROM quizzes WHERE quiz_id = $1 FOR UPDATE',
          [quizId]
        );
        if (!quiz.rows[0]) return null;
        const inserted = await client.query(
          `INSERT INTO questions (quiz_id, question_text, explanation, points, display_order)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING question_id, question_text, explanation, points, display_order`,
          [quizId, data.questionText, data.explanation, data.points, data.displayOrder]
        );
        const questionId = inserted.rows[0].question_id;
        for (const option of data.options) {
          await client.query(
            'INSERT INTO options (question_id, option_text, is_correct) VALUES ($1, $2, $3)',
            [questionId, option.optionText, option.isCorrect]
          );
        }
        await client.query('UPDATE quizzes SET updated_at = now() WHERE quiz_id = $1', [quizId]);
        return questionId;
      });
      return question ? loadAdminQuestion(pool, question) : null;
    },

    async updateQuestion(questionId, data) {
      const question = await transaction(pool, async (client) => {
        const quizId = await lockQuizForQuestion(client, questionId);
        if (!quizId) return null;
        const entries = Object.entries(data);
        const values = entries.map(([, value]) => value);
        const assignments = entries.map(([key], index) => `${QUESTION_FIELDS[key]} = $${index + 1}`);
        values.push(questionId);
        await client.query(
          `UPDATE questions SET ${assignments.join(', ')} WHERE question_id = $${values.length}`,
          values
        );
        await client.query('UPDATE quizzes SET updated_at = now() WHERE quiz_id = $1', [quizId]);
        return questionId;
      });
      return question ? loadAdminQuestion(pool, question) : null;
    },

    async deleteQuestion(questionId) {
      return transaction(pool, async (client) => {
        const quizId = await lockQuizForQuestion(client, questionId);
        if (!quizId) return null;
        const quiz = await client.query(
          'SELECT is_published FROM quizzes WHERE quiz_id = $1',
          [quizId]
        );
        if (quiz.rows[0]?.is_published) {
          const questionCount = await client.query(
            'SELECT COUNT(*)::integer AS total_count FROM questions WHERE quiz_id = $1',
            [quizId]
          );
          if (questionCount.rows[0]?.total_count <= 1) {
            quizNotReady('Unpublish the quiz or add another question before deleting its last question');
          }
        }
        const attempts = await client.query(
          'SELECT 1 FROM quiz_attempts WHERE quiz_id = $1 LIMIT 1',
          [quizId]
        );
        if (attempts.rowCount) {
          throw new AppError('Questions cannot be deleted after an attempt has started; edit the question to preserve history', 409, 'QUESTION_HAS_ATTEMPTS');
        }
        const result = await client.query(
          'DELETE FROM questions WHERE question_id = $1 RETURNING question_id',
          [questionId]
        );
        await client.query('UPDATE quizzes SET updated_at = now() WHERE quiz_id = $1', [quizId]);
        return result.rows[0] || null;
      });
    },

    async createOption(questionId, data) {
      const optionId = await transaction(pool, async (client) => {
        const quizId = await lockQuizForQuestion(client, questionId);
        if (!quizId) return null;
        const existing = await client.query(
          'SELECT option_id, is_correct FROM options WHERE question_id = $1 FOR UPDATE',
          [questionId]
        );
        if (existing.rows.length >= 12) {
          quizNotReady('A question can have no more than 12 options');
        }
        if (data.isCorrect) {
          await client.query('UPDATE options SET is_correct = FALSE WHERE question_id = $1', [questionId]);
        } else if (existing.rows.filter((row) => row.is_correct).length !== 1) {
          quizNotReady('Set exactly one correct option before adding another incorrect option');
        }
        const inserted = await client.query(
          `INSERT INTO options (question_id, option_text, is_correct)
           VALUES ($1, $2, $3) RETURNING option_id`,
          [questionId, data.optionText, data.isCorrect]
        );
        await client.query('UPDATE quizzes SET updated_at = now() WHERE quiz_id = $1', [quizId]);
        return inserted.rows[0]?.option_id ?? null;
      });
      return optionId ? findAdminOption(pool, optionId) : null;
    },

    async updateOption(optionId, data) {
      const updatedId = await transaction(pool, async (client) => {
        const parent = await client.query(
          `SELECT o.question_id, z.quiz_id
           FROM options o
           JOIN questions q ON q.question_id = o.question_id
           JOIN quizzes z ON z.quiz_id = q.quiz_id
           WHERE o.option_id = $1
           FOR UPDATE OF z, o`,
          [optionId]
        );
        if (!parent.rows[0]) return null;
        const { question_id: questionId, quiz_id: quizId } = parent.rows[0];
        const options = await client.query(
          'SELECT option_id, is_correct FROM options WHERE question_id = $1 FOR UPDATE',
          [questionId]
        );
        const current = options.rows.find((row) => row.option_id === optionId);
        const nextCorrect = data.isCorrect === undefined ? current.is_correct : data.isCorrect;
        if (nextCorrect) {
          await client.query(
            'UPDATE options SET is_correct = FALSE WHERE question_id = $1 AND option_id <> $2',
            [questionId, optionId]
          );
        } else if (current.is_correct && !options.rows.some((row) => row.option_id !== optionId && row.is_correct)) {
          quizNotReady('Choose another correct option before clearing this one');
        }
        const columns = [];
        const values = [];
        if (data.optionText !== undefined) {
          values.push(data.optionText);
          columns.push(`option_text = $${values.length}`);
        }
        if (data.isCorrect !== undefined || nextCorrect !== current.is_correct) {
          values.push(nextCorrect);
          columns.push(`is_correct = $${values.length}`);
        }
        values.push(optionId);
        await client.query(
          `UPDATE options SET ${columns.join(', ')} WHERE option_id = $${values.length}`,
          values
        );
        await client.query('UPDATE quizzes SET updated_at = now() WHERE quiz_id = $1', [quizId]);
        return optionId;
      });
      return updatedId ? findAdminOption(pool, updatedId) : null;
    },

    async deleteOption(optionId) {
      return transaction(pool, async (client) => {
        const parent = await client.query(
          `SELECT o.question_id, z.quiz_id
           FROM options o
           JOIN questions q ON q.question_id = o.question_id
           JOIN quizzes z ON z.quiz_id = q.quiz_id
           WHERE o.option_id = $1
           FOR UPDATE OF z, o`,
          [optionId]
        );
        if (!parent.rows[0]) return null;
        const { question_id: questionId, quiz_id: quizId } = parent.rows[0];
        const options = await client.query(
          'SELECT option_id, is_correct FROM options WHERE question_id = $1 FOR UPDATE',
          [questionId]
        );
        const remaining = options.rows.filter((row) => row.option_id !== optionId);
        if (remaining.length < 2 || remaining.filter((row) => row.is_correct).length !== 1) {
          quizNotReady('Keep at least two options and exactly one correct option for each question');
        }
        const deleted = await client.query(
          'DELETE FROM options WHERE option_id = $1 RETURNING option_id',
          [optionId]
        );
        await client.query('UPDATE quizzes SET updated_at = now() WHERE quiz_id = $1', [quizId]);
        return deleted.rows[0] || null;
      });
    }
  };
}

async function findAdminOption(pool, optionId) {
  const { rows } = await pool.query(
    `SELECT option_id, option_text, is_correct
     FROM options WHERE option_id = $1`,
    [optionId]
  );
  return rows[0] ? optionFromRow(rows[0]) : null;
}

async function loadAdminQuestion(pool, questionId) {
  const { rows } = await pool.query(
    `SELECT question_id, question_text, explanation, points, display_order
     FROM questions WHERE question_id = $1`,
    [questionId]
  );
  if (!rows[0]) return null;
  const question = questionFromRow(rows[0]);
  const options = await pool.query(
    `SELECT option_id, option_text, is_correct
     FROM options WHERE question_id = $1 ORDER BY option_id`,
    [questionId]
  );
  question.options = options.rows.map((row) => optionFromRow(row));
  return question;
}
