import { request } from './request.js';

export const login = (email, password) =>
  request('/auth/login', { method: 'POST', body: { email, password } }).then((r) => r.data);
export const register = (email, password) =>
  request('/auth/register', { method: 'POST', body: { email, password } }).then((r) => r.data);
export const getMe = () => request('/me').then((r) => r.data);