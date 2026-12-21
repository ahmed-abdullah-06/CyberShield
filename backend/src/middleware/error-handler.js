// Centralized error handling. Clients never receive stack traces, credentials,
// connection strings, or request bodies.

import { sendError } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status <= 599
    ? err.status
    : 500;
  const expected = err instanceof AppError || status < 500;
  const code = status === 500 ? 'INTERNAL_ERROR' : (err.code || 'REQUEST_FAILED');
  const message = status === 500 ? 'An unexpected error occurred' : (err.message || 'Request failed');

  // Safe logging: only name, code, and (for expected errors) message.
  // No request URL, headers, body, or secrets are logged.
  if (expected) {
    console.error(`[error] ${err?.name || 'Error'} (${code}): ${message}`);
  } else {
    console.error(`[error] Unexpected ${err?.name || 'Error'} (${err?.code || 'no code'})`);
    if (envIsDevelopment()) {
      console.error(err?.stack || 'No stack available');
    }
  }

  return sendError(res, { status, code, message });
}

function envIsDevelopment() {
  return (process.env.NODE_ENV || 'development') === 'development';
}
