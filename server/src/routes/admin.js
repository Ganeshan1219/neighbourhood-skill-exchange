import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import HelpRequest from '../models/HelpRequest.js';
import Skill from '../models/Skill.js';
import SkillCategory from '../models/SkillCategory.js';
import { skillCategorySeeds, skillSeeds, slugifySkill } from '../data/skillCatalogue.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { seedSkillCatalogue } from '../services/skillSeeder.js';

const router = Router();
const duplicateKey = error => error?.code === 11000;
const cleanString = value => typeof value === 'string' ? value.trim() : null;
let skillSeedInProgress = false;

router.use(protect, adminOnly);

router.get('/overview', async (req, res, next) => {
  try {
    const [users, requests, open, completed, reported, areas] = await Promise.all([
      User.countDocuments({ active: true }),
      HelpRequest.countDocuments(),
      HelpRequest.countDocuments({ status: 'Open' }),
      HelpRequest.countDocuments({ status: 'Completed' }),
      HelpRequest.countDocuments({ 'reports.0': { $exists: true } }),
      User.distinct('neighbourhood'),
    ]);
    const [avg, rating] = await Promise.all([
      HelpRequest.aggregate([
        { $match: { responseSeconds: { $ne: null } } },
        { $group: { _id: null, avg: { $avg: '$responseSeconds' } } },
      ]),
      HelpRequest.aggregate([
        { $match: { 'feedback.rating': { $exists: true } } },
        { $group: { _id: null, avg: { $avg: '$feedback.rating' }, count: { $sum: 1 } } },
      ]),
    ]);
    return res.json({
      users,
      requests,
      open,
      completed,
      reported,
      neighbourhoods: areas.length,
      averageResponseSeconds: Math.round(avg[0]?.avg || 0),
      satisfaction: Math.round((rating[0]?.avg || 0) * 10) / 10,
      feedbackCount: rating[0]?.count || 0,
      resolutionRate: requests ? Math.round(completed / requests * 100) : 0,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    return res.json({ users: await User.find().select('-password').sort({ createdAt: -1 }).limit(300) });
  } catch (error) {
    return next(error);
  }
});

router.patch('/users/:id/verify', async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { verified: !!req.body.verified }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json({ user });
  } catch (error) {
    return next(error);
  }
});

router.patch('/users/:id/disable', async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { active: false }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json({ user });
  } catch (error) {
    return next(error);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const requests = await HelpRequest.find({ 'reports.0': { $exists: true } })
      .populate('requester helper', 'name email')
      .sort({ updatedAt: -1 });
    return res.json({ requests });
  } catch (error) {
    return next(error);
  }
});

router.get('/skills', async (req, res, next) => {
  try {
    const [categories, skills] = await Promise.all([
      SkillCategory.find().sort({ order: 1, name: 1 }).lean(),
      Skill.find().populate('category', 'name slug active').sort({ name: 1 }).lean(),
    ]);
    const databaseName = mongoose.connection.db?.databaseName || null;
    const expectedDatabaseName = process.env.SKILL_SEED_EXPECTED_DB?.trim() || null;
    return res.json({
      categories,
      skills,
      seedStatus: {
        databaseName,
        expectedDatabaseName,
        canSeed: Boolean(databaseName && expectedDatabaseName === databaseName),
        predefinedCategories: skillCategorySeeds.length,
        predefinedSkills: skillSeeds.length,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/skills/seed', async (req, res) => {
  if (skillSeedInProgress) {
    return res.status(409).json({ message: 'A catalogue seed operation is already in progress' });
  }

  skillSeedInProgress = true;
  try {
    const result = await seedSkillCatalogue();
    return res.json(result);
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 500;
    if (status >= 500) {
      console.error(`Skill catalogue seed failed (${error.name || 'Error'}${error.code ? `, code ${error.code}` : ''})`);
    }
    return res.status(status).json({
      message: status >= 500 ? 'Skill catalogue seeding failed; check server logs' : error.message,
    });
  } finally {
    skillSeedInProgress = false;
  }
});

router.post('/skills/categories', async (req, res, next) => {
  try {
    const name = cleanString(req.body.name);
    const description = cleanString(req.body.description) || '';
    const icon = cleanString(req.body.icon) || 'Sparkles';
    const order = req.body.order === undefined ? 0 : Number(req.body.order);
    if (!name || name.length > 60) return res.status(400).json({ message: 'Category name is required and must be 60 characters or fewer' });
    if (description.length > 240) return res.status(400).json({ message: 'Category description must be 240 characters or fewer' });
    if (icon.length > 40 || !Number.isInteger(order) || order < 0 || order > 999) {
      return res.status(400).json({ message: 'Category icon or order is invalid' });
    }

    const category = await SkillCategory.create({
      name,
      slug: slugifySkill(cleanString(req.body.slug) || name),
      description,
      icon,
      order,
      active: req.body.active !== false,
    });
    return res.status(201).json({ category });
  } catch (error) {
    if (duplicateKey(error)) return res.status(409).json({ message: 'A category with this name already exists' });
    return next(error);
  }
});

router.patch('/skills/categories/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid category id' });
    const updates = {};
    if (req.body.name !== undefined) {
      const name = cleanString(req.body.name);
      if (!name || name.length > 60) return res.status(400).json({ message: 'Category name is required and must be 60 characters or fewer' });
      updates.name = name;
      updates.slug = slugifySkill(cleanString(req.body.slug) || name);
    } else if (req.body.slug !== undefined) {
      const slug = cleanString(req.body.slug);
      if (!slug || slug.length > 80) return res.status(400).json({ message: 'Category slug is invalid' });
      updates.slug = slugifySkill(slug);
    }
    if (req.body.description !== undefined) {
      const description = cleanString(req.body.description);
      if (description === null || description.length > 240) return res.status(400).json({ message: 'Category description must be 240 characters or fewer' });
      updates.description = description;
    }
    if (req.body.icon !== undefined) {
      const icon = cleanString(req.body.icon);
      if (!icon || icon.length > 40) return res.status(400).json({ message: 'Category icon is invalid' });
      updates.icon = icon;
    }
    if (req.body.order !== undefined) {
      const order = Number(req.body.order);
      if (!Number.isInteger(order) || order < 0 || order > 999) return res.status(400).json({ message: 'Category order is invalid' });
      updates.order = order;
    }
    if (req.body.active !== undefined) {
      if (typeof req.body.active !== 'boolean') return res.status(400).json({ message: 'Category active must be a boolean' });
      updates.active = req.body.active;
    }
    const category = await SkillCategory.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!category) return res.status(404).json({ message: 'Skill category not found' });
    return res.json({ category });
  } catch (error) {
    if (duplicateKey(error)) return res.status(409).json({ message: 'A category with this name already exists' });
    return next(error);
  }
});

router.post('/skills', async (req, res, next) => {
  try {
    const name = cleanString(req.body.name);
    const categoryValue = cleanString(req.body.category);
    const description = cleanString(req.body.description) || '';
    const keywords = req.body.keywords === undefined ? [] : req.body.keywords;
    if (!name || name.length > 80) return res.status(400).json({ message: 'Skill name is required and must be 80 characters or fewer' });
    if (!categoryValue) return res.status(400).json({ message: 'A category is required' });
    if (description.length > 300) return res.status(400).json({ message: 'Skill description must be 300 characters or fewer' });
    if (!Array.isArray(keywords) || keywords.length > 20 || keywords.some(value => typeof value !== 'string' || value.trim().length > 80)) {
      return res.status(400).json({ message: 'Provide no more than 20 keywords of 80 characters or fewer' });
    }
    const category = await SkillCategory.findOne({
      active: true,
      $or: [
        { slug: categoryValue },
        ...(mongoose.isValidObjectId(categoryValue) ? [{ _id: categoryValue }] : []),
      ],
    });
    if (!category) return res.status(400).json({ message: 'Select an active skill category' });
    const skill = await Skill.create({
      name,
      slug: slugifySkill(cleanString(req.body.slug) || name),
      category: category._id,
      description,
      keywords: [...new Set(keywords.map(value => value.trim().toLocaleLowerCase()).filter(Boolean))],
      icon: cleanString(req.body.icon) || category.icon,
      featured: req.body.featured === true,
      popular: req.body.popular === true,
      active: req.body.active !== false,
      seeded: false,
    });
    return res.status(201).json({ skill });
  } catch (error) {
    if (duplicateKey(error)) return res.status(409).json({ message: 'A skill with this name already exists' });
    return next(error);
  }
});

router.patch('/skills/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid skill id' });
    const updates = {};
    if (req.body.name !== undefined) {
      const name = cleanString(req.body.name);
      if (!name || name.length > 80) return res.status(400).json({ message: 'Skill name is required and must be 80 characters or fewer' });
      updates.name = name;
      updates.slug = slugifySkill(cleanString(req.body.slug) || name);
    } else if (req.body.slug !== undefined) {
      const slug = cleanString(req.body.slug);
      if (!slug || slug.length > 80) return res.status(400).json({ message: 'Skill slug is invalid' });
      updates.slug = slugifySkill(slug);
    }
    if (req.body.category !== undefined) {
      const categoryValue = cleanString(req.body.category);
      const category = categoryValue && await SkillCategory.findOne({
        active: true,
        $or: [
          { slug: categoryValue },
          ...(mongoose.isValidObjectId(categoryValue) ? [{ _id: categoryValue }] : []),
        ],
      });
      if (!category) return res.status(400).json({ message: 'Select an active skill category' });
      updates.category = category._id;
      if (req.body.icon === undefined) updates.icon = category.icon;
    }
    if (req.body.description !== undefined) {
      const description = cleanString(req.body.description);
      if (description === null || description.length > 300) return res.status(400).json({ message: 'Skill description must be 300 characters or fewer' });
      updates.description = description;
    }
    if (req.body.keywords !== undefined) {
      const { keywords } = req.body;
      if (!Array.isArray(keywords) || keywords.length > 20 || keywords.some(value => typeof value !== 'string' || value.trim().length > 80)) {
        return res.status(400).json({ message: 'Provide no more than 20 keywords of 80 characters or fewer' });
      }
      updates.keywords = [...new Set(keywords.map(value => value.trim().toLocaleLowerCase()).filter(Boolean))];
    }
    if (req.body.icon !== undefined) {
      const icon = cleanString(req.body.icon);
      if (!icon || icon.length > 40) return res.status(400).json({ message: 'Skill icon is invalid' });
      updates.icon = icon;
    }
    for (const field of ['active', 'featured', 'popular']) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== 'boolean') return res.status(400).json({ message: `${field} must be a boolean` });
        updates[field] = req.body[field];
      }
    }
    const skill = await Skill.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
      .populate('category', 'name slug icon active');
    if (!skill) return res.status(404).json({ message: 'Skill not found' });
    return res.json({ skill });
  } catch (error) {
    if (duplicateKey(error)) return res.status(409).json({ message: 'A skill with this name already exists' });
    return next(error);
  }
});

export default router;
