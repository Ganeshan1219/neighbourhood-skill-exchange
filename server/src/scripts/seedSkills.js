import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { safeErrorSummary } from '../config/db.js';
import { seedSkillCatalogue } from '../services/skillSeeder.js';

const serverEnvPath = resolve(dirname(fileURLToPath(import.meta.url)), '../../.env');
dotenv.config({ path: serverEnvPath });

try {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI environment variable is required');

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  const result = await seedSkillCatalogue();
  console.log(JSON.stringify(result));
} catch (error) {
  console.error(`Skill catalogue seed failed: ${safeErrorSummary(error, process.env.MONGO_URI)}`);
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
