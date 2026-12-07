import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/readinglist';
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in server/.env');
  process.exit(1);
}
if (ADMIN_PASSWORD.length < 8 || Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) {
  console.error('ADMIN_PASSWORD must be at least 8 characters and at most 72 bytes');
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await User.deleteMany({ role: 'admin', email: { $ne: email } }); // tek yönetici
  await User.findOneAndUpdate(
    { email },
    { $set: { passwordHash, role: 'admin' } },
    { upsert: true, setDefaultsOnInsert: true }
  );
  console.log(`Administrator ready: ${email}`);
} catch (err) {
  console.error('seed-admin failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}