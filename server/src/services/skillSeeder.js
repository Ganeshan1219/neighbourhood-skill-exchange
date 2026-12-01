import mongoose from 'mongoose';
import Skill from '../models/Skill.js';
import SkillCategory from '../models/SkillCategory.js';
import { skillCategorySeeds, skillSeeds } from '../data/skillCatalogue.js';

function counts(total, inserted) {
  return {
    total,
    inserted,
    alreadyExisting: total - inserted,
  };
}

export async function seedSkillCatalogue({
  databaseName = mongoose.connection.db?.databaseName,
  expectedDatabaseName = process.env.SKILL_SEED_EXPECTED_DB?.trim(),
  SkillModel = Skill,
  SkillCategoryModel = SkillCategory,
} = {}) {
  if (!databaseName) {
    const error = new Error('MongoDB is not connected');
    error.status = 503;
    throw error;
  }
  if (!expectedDatabaseName) {
    const error = new Error('SKILL_SEED_EXPECTED_DB must be configured before seeding');
    error.status = 503;
    throw error;
  }
  if (databaseName !== expectedDatabaseName) {
    const error = new Error(
      `Seeding blocked: connected database "${databaseName}" does not match the configured expected database`,
    );
    error.status = 409;
    throw error;
  }

  const categoryResult = await SkillCategoryModel.bulkWrite(skillCategorySeeds.map(category => ({
    updateOne: {
      filter: { slug: category.slug },
      update: { $setOnInsert: { ...category, active: true } },
      upsert: true,
    },
  })), { ordered: false });

  const categories = await SkillCategoryModel.find({
    slug: { $in: skillCategorySeeds.map(category => category.slug) },
  }).select('_id slug').lean();
  const categoryIds = new Map(categories.map(category => [category.slug, category._id]));
  if (categoryIds.size !== skillCategorySeeds.length) {
    throw new Error('Not all predefined skill categories are available after upsert');
  }

  const skillOperations = skillSeeds.map(skill => {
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

  const skillResult = await SkillModel.bulkWrite(skillOperations, { ordered: false });

  return {
    databaseName,
    categories: counts(skillCategorySeeds.length, categoryResult.upsertedCount),
    skills: counts(skillSeeds.length, skillResult.upsertedCount),
  };
}
