import { AppError } from '../utils/app-error.js';

const DIFFICULTIES = new Set(['beginner', 'intermediate', 'advanced']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function invalid(message) {
  throw new AppError(message, 400, 'VALIDATION_ERROR');
}

function requireObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    invalid('Request body must be an object');
  }
}

function validateDescription(value, field, maxLength) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    invalid(`${field} must be a string of ${maxLength} characters or fewer`);
  }
  return value.trim() || null;
}

export function validateCategoryInput(body = {}, { partial = false } = {}) {
  requireObject(body);
  const result = {};

  if (body.categoryName !== undefined) {
    if (typeof body.categoryName !== 'string' || body.categoryName.trim().length < 1 || body.categoryName.trim().length > 120) {
      invalid('categoryName must be between 1 and 120 characters');
    }
    result.categoryName = body.categoryName.trim();
  } else if (!partial) {
    invalid('categoryName is required');
  }

  if (body.description !== undefined) {
    result.description = validateDescription(body.description, 'description', 1000);
  } else if (!partial) {
    result.description = null;
  }

  if (partial && Object.keys(result).length === 0) {
    invalid('Provide at least one category field to update');
  }
  return result;
}

export function validateLessonInput(body = {}, { partial = false } = {}) {
  requireObject(body);
  const result = {};

  if (body.categoryId !== undefined) {
    const categoryId = Number(body.categoryId);
    if (!Number.isSafeInteger(categoryId) || categoryId < 1) {
      invalid('categoryId must be a positive integer');
    }
    result.categoryId = categoryId;
  } else if (!partial) {
    invalid('categoryId is required');
  }

  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.trim().length > 200) {
      invalid('title must be between 1 and 200 characters');
    }
    result.title = body.title.trim();
  } else if (!partial) {
    invalid('title is required');
  }

  if (body.description !== undefined) {
    result.description = validateDescription(body.description, 'description', 2000);
  } else if (!partial) {
    result.description = null;
  }

  if (body.content !== undefined) {
    if (typeof body.content !== 'string' || !body.content.trim() || Buffer.byteLength(body.content, 'utf8') > 12000) {
      invalid('content must be non-empty and no larger than 12000 UTF-8 bytes');
    }
    result.content = body.content.trim();
  } else if (!partial) {
    invalid('content is required');
  }

  if (body.difficulty !== undefined) {
    if (!DIFFICULTIES.has(body.difficulty)) {
      invalid('difficulty must be beginner, intermediate, or advanced');
    }
    result.difficulty = body.difficulty;
  } else if (!partial) {
    result.difficulty = 'beginner';
  }

  if (body.estimatedMinutes !== undefined) {
    const estimatedMinutes = Number(body.estimatedMinutes);
    if (!Number.isInteger(estimatedMinutes) || estimatedMinutes < 1 || estimatedMinutes > 240) {
      invalid('estimatedMinutes must be an integer between 1 and 240');
    }
    result.estimatedMinutes = estimatedMinutes;
  } else if (!partial) {
    result.estimatedMinutes = 5;
  }

  if (partial && Object.keys(result).length === 0) {
    invalid('Provide at least one lesson field to update');
  }
  return result;
}

export function validateLessonId(value) {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new AppError('Lesson not found', 404, 'LESSON_NOT_FOUND');
  }
  return value;
}

export function validateCategoryId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    invalid('categoryId must be a positive integer');
  }
  return Number(value);
}

function pagination(query = {}) {
  const limitValue = query.limit === undefined ? 20 : Number(query.limit);
  const offsetValue = query.offset === undefined ? 0 : Number(query.offset);
  if (!Number.isInteger(limitValue) || limitValue < 1 || limitValue > 100) {
    invalid('limit must be an integer between 1 and 100');
  }
  if (!Number.isInteger(offsetValue) || offsetValue < 0) {
    invalid('offset must be a non-negative integer');
  }
  return { limit: limitValue, offset: offsetValue };
}

export function validateLessonListQuery(query = {}) {
  const page = pagination(query);
  let categoryId = null;
  if (query.categoryId !== undefined) {
    categoryId = validateCategoryId(String(query.categoryId));
  }
  return { ...page, categoryId };
}

export function validateAdminLessonListQuery(query = {}) {
  return validateLessonListQuery(query);
}
