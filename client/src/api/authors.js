import { request } from './request.js';

export const listAuthors = (signal) => request('/authors', { signal }).then((r) => r.data);
export const createAuthor = (author) => request('/authors', { method: 'POST', body: author }).then((r) => r.data);
export const deleteAuthor = (id) => request(`/authors/${id}`, { method: 'DELETE' }).then(() => undefined);