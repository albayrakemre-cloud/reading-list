import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import Author from './models/Author.js';
import Book from './models/Book.js';
import User from './models/User.js';
import { handleRouteError } from './errors.js';
import { parseListQuery } from './listQuery.js';
import { requestLogger } from './middleware/logger.js';
import { validateId } from './middleware/validateId.js';
import { requireAuth, requireRole } from './middleware/auth.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env');
  process.exit(1);
}

const PORT = process.env.PORT ?? 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';
const BCRYPT_COST = 12;
const DUMMY_HASH = await bcrypt.hash('dummy-password-for-timing', BCRYPT_COST);

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init(), User.init()]);
} catch (err) {
  const safeUri = MONGODB_URI.replace(/\/\/[^@/]*@/, '//***@');
  console.error(`Could not connect to MongoDB at ${safeUri}: ${err.message}`);
  process.exit(1);
}

const app = express();
app.use(requestLogger);
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));
app.use(express.json());

const AUTHOR_FIELDS = ['name', 'born'];
const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags']; // owner YOK

const pick = (body, fields) =>
  Object.fromEntries(fields.filter((f) => body && Object.hasOwn(body, f)).map((f) => [f, body[f]]));

const route = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    handleRouteError(err, res, next);
  }
};

const AUTHOR_POPULATE = { path: 'author', select: 'name' }; // JSON'da { id, name }

async function authorProblem(authorId) {
  if (!mongoose.isObjectIdOrHexString(authorId) || !(await Author.exists({ _id: authorId }))) {
    return 'author must be the id of an existing author';
  }
  return null;
}

app.post('/api/auth/register', route(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'email and password must be strings' });
  }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and at most 72 bytes' });
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.create({ email, passwordHash });
  res.status(201).json(user);
}));

app.post('/api/auth/login', route(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'email and password must be strings' });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) {
    return res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });
  res.json({ token, user });
}));
app.use(['/api/me', '/api/books', '/api/authors', '/api/stats'], requireAuth);

app.get('/api/me', (req, res) => res.json(req.user));

app.get('/api/authors', route(async (req, res) => {
  res.json(await Author.find().sort({ name: 1 }));
}));

app.get('/api/authors/:id', validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  res.json(author);
}));

app.post('/api/authors', route(async (req, res) => {
  const author = await Author.create(pick(req.body, AUTHOR_FIELDS));
  res.status(201).location(`/api/authors/${author.id}`).json(author);
}));

app.patch('/api/authors/:id', requireRole('admin'), validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  author.set(pick(req.body, AUTHOR_FIELDS));
  await author.save();
  res.json(author);
}));

app.delete('/api/authors/:id', requireRole('admin'), validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  if (await Book.exists({ author: author._id })) {
    return res.status(409).json({ error: 'Author still has books and cannot be deleted' });
  }
  await author.deleteOne();
  res.status(204).end();
}));

app.get('/api/stats', route(async (req, res) => {
  const [result] = await Book.aggregate([
    { $match: { owner: req.user._id } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              read: { $sum: { $cond: ['$read', 1, 0] } },
              averageRating: { $avg: '$rating' },
            },
          },
        ],
        genres: [{ $group: { _id: '$genre', count: { $sum: 1 } } }],
      },
    },
  ]);
  const totals = result.totals[0] ?? { total: 0, read: 0, averageRating: null };
  res.json({
    total: totals.total,
    read: totals.read,
    unread: totals.total - totals.read,
    averageRating: totals.averageRating === null ? null : Math.round(totals.averageRating * 10) / 10,
    byGenre: Object.fromEntries(result.genres.map((g) => [g._id, g.count])),
  });
}));

app.get('/api/books', route(async (req, res) => {
  const { filter, sortSpec, limit, page } = parseListQuery(req.query);
  const scoped = { ...filter, owner: req.user._id };
  const [books, total] = await Promise.all([
    Book.find(scoped).sort(sortSpec).skip((page - 1) * limit).limit(limit).populate(AUTHOR_POPULATE),
    Book.countDocuments(scoped),
  ]);
  res.set('X-Total-Count', String(total));
  res.json(books);
}));

app.get('/api/books/:id', validateId, route(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id }).populate(AUTHOR_POPULATE);
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.json(book);
}));

app.post('/api/books', route(async (req, res) => {
  const data = pick(req.body, BOOK_FIELDS); // body'deki owner yok sayılır
  if (data.author !== undefined) {
    const problem = await authorProblem(data.author);
    if (problem) return res.status(400).json({ error: problem });
  }
  const book = new Book({ ...data, owner: req.user._id }); // owner token'dan
  await book.save();
  await book.populate(AUTHOR_POPULATE);
  res.status(201).location(`/api/books/${book.id}`).json(book);
}));

app.put('/api/books/:id', validateId, route(async (req, res) => {
  const body = pick(req.body, BOOK_FIELDS);
  if (body.author !== undefined) {
    const problem = await authorProblem(body.author);
    if (problem) return res.status(400).json({ error: problem });
  }
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: 'Book not found' });
  book.set({
    title: body.title,
    author: body.author,
    year: body.year,
    genre: body.genre ?? 'other',
    read: body.read ?? false,
    rating: body.rating ?? null,
    tags: body.tags ?? [],
  });
  await book.save();
  await book.populate(AUTHOR_POPULATE);
  res.json(book);
}));

app.patch('/api/books/:id', validateId, route(async (req, res) => {
  const changes = pick(req.body, BOOK_FIELDS);
  if (changes.author !== undefined) {
    const problem = await authorProblem(changes.author);
    if (problem) return res.status(400).json({ error: problem });
  }
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: 'Book not found' });
  book.set(changes); // owner asla değişmez
  await book.save();
  await book.populate(AUTHOR_POPULATE);
  res.json(book);
}));

app.delete('/api/books/:id', validateId, route(async (req, res) => {
  const book = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.status(204).end();
}));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }
  next(err);
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Something went wrong' });
});

app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));