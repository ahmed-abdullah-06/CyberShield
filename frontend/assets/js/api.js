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

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const csrfToken = readCookie('XSRF-TOKEN');
  if (csrfToken && !['GET', 'HEAD'].includes(method.toUpperCase())) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin'
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = { success: false, message: 'The server returned an invalid response' };
  }

  if (!response.ok || payload.success === false) {
    const error = new Error(payload.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = payload.code;
    throw error;
  }

  return payload.data;
}
