import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';
const { SEED_PASSWORD } = process.env;

if (!SEED_PASSWORD || SEED_PASSWORD.length < 8) {
  console.error('SEED_PASSWORD is missing or too short. Set it in server/.env');
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Book.deleteMany({}), Author.deleteMany({}), User.deleteMany({})]);
  await Promise.all([User.syncIndexes(), Author.syncIndexes(), Book.syncIndexes()]);

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);
  const [alice, bob] = await User.create([
    { email: 'alice@example.com', passwordHash },
    { email: 'bob@example.com', passwordHash },
  ]);
  await User.create({ email: 'admin@example.com', passwordHash, role: 'admin' });

  const [orwell, austen, tolkien, sagan] = await Author.create([
    { name: 'George Orwell', born: 1903 },
    { name: 'Jane Austen', born: 1775 },
    { name: 'J.R.R. Tolkien', born: 1892 },
    { name: 'Carl Sagan', born: 1934 },
  ]);

  await Book.create([
    { owner: alice._id, title: '1984', author: orwell._id, year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'dystopia'] },
    { owner: alice._id, title: 'Animal Farm', author: orwell._id, year: 1945, genre: 'fiction', read: true, rating: 4, tags: ['classic'] },
    { owner: alice._id, title: 'Emma', author: austen._id, year: 1815, genre: 'fiction' },
    { owner: alice._id, title: 'Pride and Prejudice', author: austen._id, year: 1813, genre: 'fiction', read: true, rating: 5 },
    { owner: bob._id, title: 'The Hobbit', author: tolkien._id, year: 1937, genre: 'fantasy', read: true, rating: 4, tags: ['adventure'] },
    { owner: bob._id, title: 'The Silmarillion', author: tolkien._id, year: 1977, genre: 'fantasy' },
    { owner: bob._id, title: 'Cosmos', author: sagan._id, year: 1980, genre: 'science', tags: ['space'] },
    { owner: bob._id, title: '1984', author: orwell._id, year: 1949, genre: 'fiction' }, // aynı kitap, başka kullanıcı: serbest
  ]);

  console.log('Seed complete: 3 users (2 normal, 1 admin), 4 authors, 8 books');
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}