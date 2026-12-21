// One JSON shape for every response, as required by spec section 14.

export function sendSuccess(res, { message = 'OK', data = {}, status = 200 } = {}) {
  return res.status(status).json({ success: true, message, data });
}

export function sendError(res, { message = 'Request failed', code = 'REQUEST_FAILED', status = 400, details } = {}) {
  const body = { success: false, message, code };
  if (details !== undefined) {
    body.details = details;
  }
  return res.status(status).json(body);
}
