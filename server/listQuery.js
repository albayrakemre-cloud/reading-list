import mongoose from 'mongoose';
import { GENRES } from './models/Book.js';
import { BadRequestError } from './errors.js';

const SORT_FIELDS = ['title', 'year', 'rating', 'createdAt'];
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function single(query, name) {
  const value = query[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new BadRequestError(`${name} must be given exactly once`);
  return value;
}

function integer(value, name, min, max) {
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
    throw new BadRequestError(`${name} must be an integer from ${min} to ${max}`);
  }
  return Number(value);
}

export function parseListQuery(query) {
  const filter = {};

  const genre = single(query, 'genre');
  if (genre !== undefined) {
    if (!GENRES.includes(genre)) throw new BadRequestError(`genre must be one of: ${GENRES.join(', ')}`);
    filter.genre = genre;
  }

  const read = single(query, 'read');
  if (read !== undefined) {
    if (read !== 'true' && read !== 'false') throw new BadRequestError('read must be true or false');
    filter.read = read === 'true';
  }

  const author = single(query, 'author');
  if (author !== undefined) {
    if (!mongoose.isObjectIdOrHexString(author)) throw new BadRequestError('author must be a valid id');
    filter.author = author;
  }

  const tag = single(query, 'tag');
  if (tag !== undefined) {
    const t = tag.trim().toLowerCase();
    if (t.length < 1 || t.length > 20) throw new BadRequestError('tag must have 1 to 20 characters');
    filter.tags = t; // dizide eşleşme
  }

  const q = single(query, 'q');
  if (q !== undefined && q.trim() !== '') {
    if (q.length > 100) throw new BadRequestError('q is too long');
    filter.title = { $regex: escapeRegex(q.trim()), $options: 'i' }; // kullanıcı metni kaçışlanır
  }

  const sort = single(query, 'sort') ?? 'createdAt';
  if (!SORT_FIELDS.includes(sort)) throw new BadRequestError(`sort must be one of: ${SORT_FIELDS.join(', ')}`);

  const order = single(query, 'order') ?? 'asc';
  if (order !== 'asc' && order !== 'desc') throw new BadRequestError('order must be asc or desc');

  const limitRaw = single(query, 'limit');
  const pageRaw = single(query, 'page');
  const limit = limitRaw === undefined ? 10 : integer(limitRaw, 'limit', 1, 50);
  const page = pageRaw === undefined ? 1 : integer(pageRaw, 'page', 1, 1_000_000);

  return { filter, sortSpec: { [sort]: order === 'asc' ? 1 : -1, _id: 1 }, limit, page };
}