import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Book.deleteMany({}), Author.deleteMany({})]);
  await Promise.all([Author.syncIndexes(), Book.syncIndexes()]);

  const [orwell, austen, tolkien, sagan] = await Author.create([
    { name: 'George Orwell', born: 1903 },
    { name: 'Jane Austen', born: 1775 },
    { name: 'J.R.R. Tolkien', born: 1892 },
    { name: 'Carl Sagan', born: 1934 },
  ]);

  await Book.create([
    { title: '1984', author: orwell._id, year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'dystopia'] },
    { title: 'Animal Farm', author: orwell._id, year: 1945, genre: 'fiction', read: true, rating: 4, tags: ['classic'] },
    { title: 'Emma', author: austen._id, year: 1815, genre: 'fiction' },
    { title: 'Pride and Prejudice', author: austen._id, year: 1813, genre: 'fiction', read: true, rating: 5 },
    { title: 'The Hobbit', author: tolkien._id, year: 1937, genre: 'fantasy', read: true, rating: 4, tags: ['adventure'] },
    { title: 'The Silmarillion', author: tolkien._id, year: 1977, genre: 'fantasy' },
    { title: 'Cosmos', author: sagan._id, year: 1980, genre: 'science', tags: ['space'] },
    { title: 'Pale Blue Dot', author: sagan._id, year: 1994, genre: 'science', read: true, tags: ['space', 'classic'] },
  ]);

  console.log('Seed complete: 4 authors, 8 books');
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}