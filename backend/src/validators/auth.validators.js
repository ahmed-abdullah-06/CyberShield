import { AppError } from '../utils/app-error.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isText(value) {
  return typeof value === 'string';
}

export function validateRegistration(body = {}) {
  const errors = [];

  if (!isText(body.name) || body.name.trim().length < 2 || body.name.trim().length > 120) {
    errors.push('Name must be between 2 and 120 characters');
  }
  if (!isText(body.email) || !EMAIL_PATTERN.test(body.email.trim()) || body.email.length > 254) {
    errors.push('A valid email address is required');
  }
  if (!isText(body.password) || body.password.length < 10 || body.password.length > 128) {
    errors.push('Password must be between 10 and 128 characters');
  }

  if (errors.length) {
    throw new AppError(errors.join('; '), 400, 'VALIDATION_ERROR');
  }

  return {
    name: body.name.trim(),
    email: body.email.trim().toLowerCase(),
    password: body.password
  };
}

export function validateLogin(body = {}) {
  const errors = [];

  if (!isText(body.email) || !EMAIL_PATTERN.test(body.email.trim())) {
    errors.push('A valid email address is required');
  }
  if (!isText(body.password) || body.password.length === 0) {
    errors.push('Password is required');
  }

  if (errors.length) {
    throw new AppError(errors.join('; '), 400, 'VALIDATION_ERROR');
  }

  return { email: body.email.trim().toLowerCase(), password: body.password };
}
