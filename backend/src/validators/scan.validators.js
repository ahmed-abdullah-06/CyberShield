import { AppError } from '../utils/app-error.js';
import { MAX_URL_LENGTH } from '../config/analyzer-rules.js';

export function validateScanInput(body = {}) {
  if (typeof body.url !== 'string') {
    throw new AppError('URL must be a string', 400, 'VALIDATION_ERROR');
  }

  const url = body.url.trim();
  if (!url) {
    throw new AppError('URL is required', 400, 'VALIDATION_ERROR');
  }
  if (url.length > MAX_URL_LENGTH) {
    throw new AppError(`URL must be ${MAX_URL_LENGTH} characters or fewer`, 400, 'URL_TOO_LONG');
  }

  return { url };
}

export function validatePagination(query = {}) {
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 100);
  const offset = Math.max(Number.parseInt(query.offset, 10) || 0, 0);
  return { limit, offset };
}
