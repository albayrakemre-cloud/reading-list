import mongoose from 'mongoose';
import { jsonOptions } from './toJSON.js';

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [1, 'name must have 1 to 100 characters'],
      maxlength: [100, 'name must have 1 to 100 characters'],
      unique: true,
    },
    born: {
      type: Number,
      min: [1000, 'born must be between 1000 and the current year'],
      validate: {
        validator: (v) => v == null || (Number.isInteger(v) && v <= new Date().getFullYear()),
        message: 'born must be an integer between 1000 and the current year',
      },
    },
  },
  { timestamps: true, strict: true, toJSON: jsonOptions }
);

export default mongoose.model('Author', authorSchema);