import { AppError } from '../utils/app-error.js';

const DIFFICULTIES = new Set(['beginner', 'intermediate', 'advanced']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const QUIZ_FIELDS = new Set(['title', 'description', 'difficulty', 'passingScore']);
const QUESTION_FIELDS = new Set(['questionText', 'explanation', 'points', 'displayOrder']);

function invalid(message) {
  throw new AppError(message, 400, 'VALIDATION_ERROR');
}

function requireObject(value, label = 'Request body') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid(`${label} must be an object`);
  }
}

function rejectUnknownFields(value, allowed, label) {
  const unexpected = Object.keys(value).find((key) => !allowed.has(key));
  if (unexpected) invalid(`${label} contains an unsupported field`);
}

function validateId(value, label) {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new AppError(`${label} not found`, 404, `${label.toUpperCase()}_NOT_FOUND`);
  }
  return value;
}

function validateText(value, field, maxLength, { nullable = false } = {}) {
  if (nullable && value === null) return null;
  if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > maxLength) {
    invalid(`${field} must be between 1 and ${maxLength} characters`);
  }
  return value.trim();
}

function validateNullableText(value, field, maxLength) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    invalid(`${field} must be a string of ${maxLength} characters or fewer`);
  }
  return value.trim() || null;
}

export function validateQuizId(value) {
  return validateId(value, 'Quiz');
}

export function validateAttemptId(value) {
  return validateId(value, 'Attempt');
}

export function validateQuestionId(value) {
  return validateId(value, 'Question');
}

export function validateOptionId(value) {
  return validateId(value, 'Option');
}

export function validateQuizInput(body, { partial = false } = {}) {
  requireObject(body);
  rejectUnknownFields(body, QUIZ_FIELDS, 'Quiz');
  const result = {};

  if (body.title !== undefined) {
    result.title = validateText(body.title, 'title', 200);
  } else if (!partial) {
    invalid('title is required');
  }

  if (body.description !== undefined) {
    result.description = validateNullableText(body.description, 'description', 2000);
  } else if (!partial) {
    result.description = null;
  }

  if (body.difficulty !== undefined) {
    if (!DIFFICULTIES.has(body.difficulty)) invalid('difficulty must be beginner, intermediate, or advanced');
    result.difficulty = body.difficulty;
  } else if (!partial) {
    result.difficulty = 'beginner';
  }

  if (body.passingScore !== undefined) {
    if (body.passingScore !== null &&
        (typeof body.passingScore !== 'number' || !Number.isFinite(body.passingScore) ||
         body.passingScore < 0 || body.passingScore > 100)) {
      invalid('passingScore must be null or a number between 0 and 100');
    }
    result.passingScore = body.passingScore;
  } else if (!partial) {
    result.passingScore = null;
  }

  if (partial && Object.keys(result).length === 0) invalid('Provide at least one quiz field to update');
  return result;
}

function validateOption(option, index) {
  requireObject(option, `options[${index}]`);
  rejectUnknownFields(option, new Set(['optionText', 'isCorrect']), `options[${index}]`);
  const result = {
    optionText: validateText(option.optionText, `options[${index}].optionText`, 500),
    isCorrect: option.isCorrect === undefined ? false : option.isCorrect
  };
  if (typeof result.isCorrect !== 'boolean') invalid(`options[${index}].isCorrect must be a boolean`);
  return result;
}

export function validateQuestionInput(body, { partial = false } = {}) {
  requireObject(body);
  const allowed = new Set(QUESTION_FIELDS);
  if (!partial) allowed.add('options');
  rejectUnknownFields(body, allowed, 'Question');
  const result = {};

  if (body.questionText !== undefined) {
    result.questionText = validateText(body.questionText, 'questionText', 1000);
  } else if (!partial) {
    invalid('questionText is required');
  }

  if (body.explanation !== undefined) {
    result.explanation = validateNullableText(body.explanation, 'explanation', 2000);
  } else if (!partial) {
    result.explanation = null;
  }

  if (body.points !== undefined) {
    if (!Number.isInteger(body.points) || body.points < 1 || body.points > 100) {
      invalid('points must be an integer between 1 and 100');
    }
    result.points = body.points;
  } else if (!partial) {
    result.points = 1;
  }

  if (body.displayOrder !== undefined) {
    if (!Number.isInteger(body.displayOrder) || body.displayOrder < 0 || body.displayOrder > 10000) {
      invalid('displayOrder must be an integer between 0 and 10000');
    }
    result.displayOrder = body.displayOrder;
  } else if (!partial) {
    result.displayOrder = 0;
  }

  if (!partial) {
    if (!Array.isArray(body.options) || body.options.length < 2 || body.options.length > 12) {
      invalid('A question must have between 2 and 12 options');
    }
    result.options = body.options.map(validateOption);
    if (result.options.filter((option) => option.isCorrect).length !== 1) {
      invalid('A question must have exactly one correct option');
    }
  } else if (Object.keys(result).length === 0) {
    invalid('Provide at least one question field to update');
  }

  return result;
}

export function validateOptionInput(body, { partial = false } = {}) {
  requireObject(body);
  rejectUnknownFields(body, new Set(['optionText', 'isCorrect']), 'Option');
  const result = {};
  if (body.optionText !== undefined) {
    result.optionText = validateText(body.optionText, 'optionText', 500);
  } else if (!partial) {
    invalid('optionText is required');
  }
  if (body.isCorrect !== undefined) {
    if (typeof body.isCorrect !== 'boolean') invalid('isCorrect must be a boolean');
    result.isCorrect = body.isCorrect;
  } else if (!partial) {
    result.isCorrect = false;
  }
  if (partial && Object.keys(result).length === 0) invalid('Provide at least one option field to update');
  return result;
}

export function validateQuizListQuery(query = {}) {
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  const offset = query.offset === undefined ? 0 : Number(query.offset);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) invalid('limit must be an integer between 1 and 100');
  if (!Number.isInteger(offset) || offset < 0) invalid('offset must be a non-negative integer');
  return { limit, offset };
}

export function validateSubmission(body) {
  requireObject(body);
  rejectUnknownFields(body, new Set(['answers']), 'Submission');
  if (!Array.isArray(body.answers) || body.answers.length < 1 || body.answers.length > 100) {
    invalid('answers must contain between 1 and 100 question answers');
  }

  const seenQuestions = new Set();
  const answers = body.answers.map((answer, index) => {
    requireObject(answer, `answers[${index}]`);
    rejectUnknownFields(answer, new Set(['questionId', 'selectedOptionId']), `answers[${index}]`);
    const questionId = validateQuestionId(answer.questionId);
    const selectedOptionId = validateOptionId(answer.selectedOptionId);
    if (seenQuestions.has(questionId)) {
      throw new AppError('Only one answer is allowed per question', 400, 'DUPLICATE_QUESTION_ANSWER');
    }
    seenQuestions.add(questionId);
    return { questionId, selectedOptionId };
  });
  return { answers };
}
