import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';

const required = ['MONGO_URI', 'BOOTSTRAP_ADMIN_NAME', 'BOOTSTRAP_ADMIN_EMAIL', 'BOOTSTRAP_ADMIN_PASSWORD', 'BOOTSTRAP_ADMIN_NEIGHBOURHOOD'];

try {
  const missing = required.filter(name => !process.env[name]?.trim());
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (process.env.BOOTSTRAP_ADMIN_PASSWORD.length < 12) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters');
  }

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  if (await User.exists({})) {
    throw new Error('Admin bootstrap is only allowed before the first user is registered');
  }

  const email = process.env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
  const admin = await User.create({
    name: process.env.BOOTSTRAP_ADMIN_NAME.trim(),
    email,
    password: await bcrypt.hash(process.env.BOOTSTRAP_ADMIN_PASSWORD, 12),
    neighbourhood: process.env.BOOTSTRAP_ADMIN_NEIGHBOURHOOD.trim(),
    role: 'admin',
  });
  console.log(`Created the initial admin account for ${admin.email}. Remove the bootstrap credentials from the environment.`);
} catch (error) {
  console.error(`Admin bootstrap failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
