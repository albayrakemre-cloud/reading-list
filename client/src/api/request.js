const API_URL = import.meta.env.VITE_API_URL;

let token = null;
let unauthorizedHandler = null;

export function setToken(value) { token = value; }
export function setUnauthorizedHandler(fn) { unauthorizedHandler = fn; }

export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  const sentToken = token;
  const hasBody = body !== undefined;
  const headers = {};
  if (hasBody) headers['Content-Type'] = 'application/json';
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: hasBody ? JSON.stringify(body) : undefined,
    signal,
  });

  let data = null;
  if (res.status !== 204) {
    try { data = await res.json(); } catch { data = null; }
  }

  if (!res.ok) {
    if (res.status === 401 && sentToken && unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status, data?.details ?? []);
  }
  return { data, headers: res.headers };
}