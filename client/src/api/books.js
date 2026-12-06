import { request } from './request.js';

export async function listBooks(params, signal) {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  ).toString();
  const { data, headers } = await request(`/books${search ? `?${search}` : ''}`, { signal });
  return { books: data, total: Number(headers.get('X-Total-Count') ?? data.length) };
}

export const createBook = (book) => request('/books', { method: 'POST', body: book }).then((r) => r.data);
export const replaceBook = (id, book) => request(`/books/${id}`, { method: 'PUT', body: book }).then((r) => r.data);
export const patchBook = (id, changes) => request(`/books/${id}`, { method: 'PATCH', body: changes }).then((r) => r.data);
export const deleteBook = (id) => request(`/books/${id}`, { method: 'DELETE' }).then(() => undefined);
export const getStats = (signal) => request('/stats', { signal }).then((r) => r.data);