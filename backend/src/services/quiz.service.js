import { AppError } from '../utils/app-error.js';
import { createQuizRepository } from '../repositories/quiz.repository.js';

function requireRow(row, kind) {
  if (!row) {
    const attempt = kind === 'attempt';
    throw new AppError(`${attempt ? 'Quiz attempt' : 'Quiz'} not found`, 404, `${attempt ? 'ATTEMPT' : 'QUIZ'}_NOT_FOUND`);
  }
  return row;
}

function optionForBrowser(option) {
  return {
    optionId: option.optionId ?? option.option_id,
    optionText: option.optionText ?? option.option_text
  };
}

function questionForBrowser(question) {
  return {
    questionId: question.questionId ?? question.question_id,
    questionText: question.questionText ?? question.question_text,
    points: question.points,
    displayOrder: question.displayOrder ?? question.display_order,
    options: (question.options || []).map(optionForBrowser)
  };
}

function quizForBrowser(quiz) {
  const questions = (quiz.questions || []).map(questionForBrowser);
  return {
    quizId: quiz.quizId ?? quiz.quiz_id,
    title: quiz.title,
    description: quiz.description ?? null,
    difficulty: quiz.difficulty,
    passingScore: quiz.passingScore ?? quiz.passing_score ?? null,
    questionCount: Number(quiz.questionCount ?? quiz.question_count ?? questions.length),
    questions
  };
}

function resultFromAttempt(attempt) {
  const snapshot = attempt.quizSnapshot ?? attempt.quiz_snapshot;
  const answers = attempt.answers || [];
  const answerByQuestion = new Map(answers.map((answer) => [
    answer.questionId ?? answer.question_id,
    answer
  ]));
  const score = Number(attempt.score);
  const passingScore = snapshot.passingScore ?? snapshot.passing_score ?? null;

  return {
    attemptId: attempt.attemptId ?? attempt.attempt_id,
    quizId: snapshot.quizId ?? snapshot.quiz_id,
    title: snapshot.title,
    difficulty: snapshot.difficulty,
    passingScore,
    passed: passingScore === null ? null : score >= Number(passingScore),
    score,
    correctAnswers: Number(attempt.correctAnswers ?? attempt.correct_answers),
    totalQuestions: Number(attempt.totalQuestions ?? attempt.total_questions),
    completedAt: attempt.completedAt ?? attempt.completed_at,
    questions: snapshot.questions.map((question) => {
      const answer = answerByQuestion.get(question.questionId ?? question.question_id);
      const selectedSnapshot = answer?.selectedOptionSnapshot ?? answer?.selected_option_snapshot;
      const selectedOptionId = selectedSnapshot?.optionId ?? answer?.selected_option_id ?? null;
      return {
        questionId: question.questionId ?? question.question_id,
        questionText: question.questionText ?? question.question_text,
        explanation: question.explanation ?? null,
        points: question.points,
        selectedOptionId,
        isCorrect: Boolean(answer?.isCorrect ?? answer?.is_correct),
        correctOptionId: question.options.find((option) => option.isCorrect || option.is_correct)?.optionId
          ?? question.options.find((option) => option.isCorrect || option.is_correct)?.option_id,
        options: question.options.map((option) => ({
          ...optionForBrowser(option),
          isCorrect: Boolean(option.isCorrect ?? option.is_correct)
        }))
      };
    })
  };
}

export function createQuizService({ quizRepository = createQuizRepository() } = {}) {
  return {
    async listPublishedQuizzes(options) {
      const result = await quizRepository.listPublishedQuizzes(options);
      return { quizzes: result.quizzes.map(quizForBrowser), total: Number(result.total) };
    },

    async getPublishedQuiz(quizId) {
      return quizForBrowser(requireRow(await quizRepository.findPublishedQuiz(quizId), 'quiz'));
    },

    async createAttempt({ quizId, userId }) {
      const attempt = requireRow(await quizRepository.createAttempt({ quizId, userId }), 'quiz');
      return {
        attemptId: attempt.attemptId,
        startedAt: attempt.startedAt,
        quiz: quizForBrowser(attempt.quizSnapshot)
      };
    },

    async submitAttempt({ attemptId, userId, answers }) {
      const attempt = requireRow(
        await quizRepository.submitAttempt({ attemptId, userId, answers }),
        'attempt'
      );
      return resultFromAttempt(attempt);
    },

    async listAttempts({ userId, limit, offset }) {
      const result = await quizRepository.listUserAttempts({ userId, limit, offset });
      return { attempts: result.attempts, total: Number(result.total) };
    },

    async getAttempt({ attemptId, userId }) {
      return resultFromAttempt(requireRow(
        await quizRepository.findUserAttempt(attemptId, userId),
        'attempt'
      ));
    },

    async listAdminQuizzes(options) {
      const result = await quizRepository.listAdminQuizzes(options);
      return { quizzes: result.quizzes, total: Number(result.total) };
    },

    async getAdminQuiz(quizId) {
      return requireRow(await quizRepository.findAdminQuiz(quizId), 'quiz');
    },

    async createQuiz(data) {
      return requireRow(await quizRepository.createQuiz(data), 'quiz');
    },

    async updateQuiz({ quizId, data }) {
      return requireRow(await quizRepository.updateQuiz(quizId, data), 'quiz');
    },

    async deleteQuiz(quizId) {
      return requireRow(await quizRepository.deleteQuiz(quizId), 'quiz');
    },

    async setQuizPublished({ quizId, isPublished }) {
      return requireRow(await quizRepository.setQuizPublished(quizId, isPublished), 'quiz');
    },

    async createQuestion({ quizId, data }) {
      return requireRow(await quizRepository.createQuestion(quizId, data), 'quiz');
    },

    async updateQuestion({ questionId, data }) {
      return requireRow(await quizRepository.updateQuestion(questionId, data), 'quiz');
    },

    async deleteQuestion(questionId) {
      return requireRow(await quizRepository.deleteQuestion(questionId), 'quiz');
    },

    async createOption({ questionId, data }) {
      return requireRow(await quizRepository.createOption(questionId, data), 'quiz');
    },

    async updateOption({ optionId, data }) {
      return requireRow(await quizRepository.updateOption(optionId, data), 'quiz');
    },

    async deleteOption(optionId) {
      return requireRow(await quizRepository.deleteOption(optionId), 'quiz');
    }
  };
}
