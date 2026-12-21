import { AppError } from '../utils/app-error.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateProfileUpdate(body = {}) {
  const errors = [];
  const result = {};

  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 120) {
      errors.push('Name must be between 2 and 120 characters');
    } else {
      result.name = body.name.trim();
    }
  }

  if (body.email !== undefined) {
    if (typeof body.email !== 'string' || !EMAIL_PATTERN.test(body.email.trim()) || body.email.length > 254) {
      errors.push('A valid email address is required');
    } else {
      result.email = body.email.trim().toLowerCase();
    }
  }

  if (Object.keys(result).length === 0) {
    errors.push('Provide at least one field to update');
  }

  if (errors.length) {
    throw new AppError(errors.join('; '), 400, 'VALIDATION_ERROR');
  }

  return result;
}

export function validateStatusUpdate(body = {}) {
  if (typeof body.is_active !== 'boolean') {
    throw new AppError('is_active must be a boolean', 400, 'VALIDATION_ERROR');
  }
  return { is_active: body.is_active };
}
