// Shared API helper. The CSRF token is read from the cookie set by the server;
// nothing authentication-related is stored in localStorage or sessionStorage.

export function readCookie(name) {
  const prefix = `${encodeURIComponent(name)}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return '';
}

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function readPayload(response) {
  try {
    return await response.json();
  } catch {
    return { success: false, message: 'The server returned an invalid response' };
  }
}

function throwIfFailed(response, payload) {
  if (!response.ok || payload.success === false) {
    const error = new Error(payload.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = payload.code;
    throw error;
  }
}

async function getCsrfToken() {
  const response = await fetch('/api/auth/csrf', {
    method: 'GET',
    credentials: 'same-origin'
  });
  const payload = await readPayload(response);
  throwIfFailed(response, payload);

  const token = payload.data?.csrfToken || readCookie('XSRF-TOKEN');
  if (!token) {
    const error = new Error('The server did not provide a CSRF token');
    error.status = response.status;
    error.code = 'CSRF_TOKEN_MISSING';
    throw error;
  }
  return token;
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const methodUpper = method.toUpperCase();
  let csrfToken = readCookie('XSRF-TOKEN');
  if (STATE_CHANGING_METHODS.has(methodUpper) && !csrfToken) {
    csrfToken = await getCsrfToken();
  }
  if (csrfToken && STATE_CHANGING_METHODS.has(methodUpper)) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin'
  });

  const payload = await readPayload(response);
  throwIfFailed(response, payload);

  return payload.data;
}
