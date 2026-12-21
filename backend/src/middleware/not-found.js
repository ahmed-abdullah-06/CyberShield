import { sendError } from '../utils/api-response.js';

export function notFound(req, res) {
  return sendError(res, {
    status: 404,
    code: 'NOT_FOUND',
    message: 'Resource not found'
  });
}
