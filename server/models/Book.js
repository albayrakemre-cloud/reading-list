import mongoose from 'mongoose';
import { jsonOptions } from './toJSON.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title must have 1 to 100 characters'],
      maxlength: [100, 'title must have 1 to 100 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'author is required'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'owner is required'],
    },
    year: {
      type: Number,
      required: [true, 'year is required'],
      min: [1000, 'year must be between 1000 and the current year'],
      validate: {
        validator: (v) => Number.isInteger(v) && v <= new Date().getFullYear(),
        message: 'year must be an integer between 1000 and the current year',
      },
    },
    genre: {
      type: String,
      enum: { values: GENRES, message: `genre must be one of: ${GENRES.join(', ')}` },
      default: 'other',
    },
    read: {
      type: Boolean,
      default: false,
      validate: {
        validator: function (v) {
          return v === true || this.rating == null;
        },
        message: 'rating is allowed only when read is true',
      },
    },
    rating: {
      type: Number,
      default: null,
      min: [1, 'rating must be an integer from 1 to 5 or null'],
      max: [5, 'rating must be an integer from 1 to 5 or null'],
      validate: {
        validator: function (v) {
          if (v == null) return true;
          return Number.isInteger(v) && this.read === true;
        },
        message: 'rating must be an integer from 1 to 5 and is allowed only when read is true',
      },
    },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, minlength: [1, 'a tag must have 1 to 20 characters'], maxlength: [20, 'a tag must have 1 to 20 characters'] }],
      validate: {
        validator: (arr) => arr.length <= 5,
        message: 'a book can have at most 5 tags',
      },
    },
  },
  { timestamps: true, strict: true, toJSON: jsonOptions }
);
bookSchema.index(
  { owner: 1, author: 1, title: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

export default mongoose.model('Book', bookSchema);