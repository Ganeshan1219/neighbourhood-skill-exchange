import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Skill from '../models/Skill.js';
import SkillCategory from '../models/SkillCategory.js';
import { skillCategorySeeds, skillSeeds } from '../data/skillCatalogue.js';

const serverEnvPath = resolve(dirname(fileURLToPath(import.meta.url)), '../../.env');
dotenv.config({ path: serverEnvPath });

try {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI environment variable is required');

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });

  const categoryResult = await SkillCategory.bulkWrite(skillCategorySeeds.map(category => ({
    updateOne: {
      filter: { slug: category.slug },
      update: { $setOnInsert: { ...category, active: true } },
      upsert: true,
    },
  })), { ordered: false });

  const categories = await SkillCategory.find({
    slug: { $in: skillCategorySeeds.map(category => category.slug) },
  }).select('_id slug').lean();
  const categoryIds = new Map(categories.map(category => [category.slug, category._id]));

  const operations = skillSeeds.map(skill => {
    const category = categoryIds.get(skill.categorySlug);
    if (!category) throw new Error(`Missing seeded category: ${skill.categorySlug}`);
    const { categorySlug, ...fields } = skill;
    return {
      updateOne: {
        filter: { slug: skill.slug },
        update: { $setOnInsert: { ...fields, category, active: true } },
        upsert: true,
      },
    };
  });

  const result = await Skill.bulkWrite(operations, { ordered: false });
  const insertedCategories = categoryResult.upsertedCount;
  const existingCategories = skillCategorySeeds.length - insertedCategories;
  const insertedSkills = result.upsertedCount;
  const existingSkills = skillSeeds.length - insertedSkills;
  console.log(
    `Skill catalogue seeded safely in database "${mongoose.connection.db.databaseName}": ` +
    `categories ${insertedCategories} inserted, ${existingCategories} already existed; ` +
    `skills ${insertedSkills} inserted, ${existingSkills} already existed.`,
  );
} catch (error) {
  console.error(`Skill catalogue seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
