import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';
import { handleRouteError } from './errors.js';
import { parseListQuery } from './listQuery.js';
import { requestLogger } from './middleware/logger.js';
import { validateId } from './middleware/validateId.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env');
  process.exit(1);
}

const PORT = process.env.PORT ?? 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';
try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init()]);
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
const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];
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

// ---- Authors ----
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

app.patch('/api/authors/:id', validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  author.set(pick(req.body, AUTHOR_FIELDS));
  await author.save();
  res.json(author);
}));

app.delete('/api/authors/:id', validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  if (await Book.exists({ author: author._id })) {
    return res.status(409).json({ error: 'Author still has books and cannot be deleted' });
  }
  await author.deleteOne();
  res.status(204).end();
}));

// ---- Stats ----
app.get('/api/stats', route(async (req, res) => {
  const [result] = await Book.aggregate([
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              read: { $sum: { $cond: ['$read', 1, 0] } },
              averageRating: { $avg: '$rating' }, // null değerleri yok sayar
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

// ---- Books ----
app.get('/api/books', route(async (req, res) => {
  const { filter, sortSpec, limit, page } = parseListQuery(req.query);
  const [books, total] = await Promise.all([
    Book.find(filter).sort(sortSpec).skip((page - 1) * limit).limit(limit).populate(AUTHOR_POPULATE),
    Book.countDocuments(filter), // aynı filtre, sayfalamadan önce
  ]);
  res.set('X-Total-Count', String(total));
  res.json(books);
}));

app.get('/api/books/:id', validateId, route(async (req, res) => {
  const book = await Book.findById(req.params.id).populate(AUTHOR_POPULATE);
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.json(book);
}));

app.post('/api/books', route(async (req, res) => {
  const data = pick(req.body, BOOK_FIELDS);
  if (data.author !== undefined) {
    const problem = await authorProblem(data.author);
    if (problem) return res.status(400).json({ error: problem });
  }
  const book = new Book(data);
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
  const book = await Book.findById(req.params.id);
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
  const book = await Book.findById(req.params.id);
  if (!book) return res.status(404).json({ error: 'Book not found' });
  book.set(changes);
  await book.save();
  await book.populate(AUTHOR_POPULATE);
  res.json(book);
}));

app.delete('/api/books/:id', validateId, route(async (req, res) => {
  const book = await Book.findByIdAndDelete(req.params.id);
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

app.use((err, req, res, next) => {
  console.error(err); // sunucuda logla
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Something went wrong' }); // iç detay yok
});

app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));