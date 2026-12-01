import { Router } from 'express';
import Skill from '../models/Skill.js';
import SkillCategory from '../models/SkillCategory.js';
import { protect } from '../middleware/auth.js';

const router = Router();
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const categories = await SkillCategory.find({ active: true }).sort({ order: 1, name: 1 }).lean();
    const activeCategoryIds = categories.map(category => category._id);
    const filter = { active: true, category: { $in: activeCategoryIds } };
    const categoryQuery = String(req.query.category || '').trim();

    if (categoryQuery) {
      const selectedCategory = categories.find(category => (
        category.slug === categoryQuery || String(category._id) === categoryQuery
      ));
      if (!selectedCategory) {
        return res.json({ categories, skills: [], recommendations: [], popular: [] });
      }
      filter.category = selectedCategory._id;
    }

    const query = String(req.query.q || req.query.query || '').trim();
    if (query.length > 80) return res.status(400).json({ message: 'Search query must be 80 characters or fewer' });
    if (query) {
      const pattern = new RegExp(escapeRegex(query), 'i');
      filter.$or = [
        { name: pattern },
        { keywords: pattern },
        { description: pattern },
      ];
    }

    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = query
      ? Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 30) : 10
      : 500;
    const [skills, recommendations, popular] = await Promise.all([
      Skill.find(filter)
        .populate('category', 'name slug icon')
        .sort({ featured: -1, name: 1 })
        .limit(limit)
        .lean(),
      Skill.find({
        active: true,
        featured: true,
        category: { $in: activeCategoryIds },
      })
        .populate('category', 'name slug icon')
        .sort({ name: 1 })
        .limit(12)
        .lean(),
      Skill.find({
        active: true,
        popular: true,
        category: { $in: activeCategoryIds },
      })
        .populate('category', 'name slug icon')
        .sort({ name: 1 })
        .limit(12)
        .lean(),
    ]);

    if (query) {
      const normalizedQuery = query.toLocaleLowerCase();
      const relevance = skill => {
        const name = skill.name.toLocaleLowerCase();
        if (name === normalizedQuery) return 3;
        if (name.startsWith(normalizedQuery)) return 2;
        if (skill.keywords.some(keyword => keyword.toLocaleLowerCase() === normalizedQuery)) return 1;
        return 0;
      };
      skills.sort((left, right) => relevance(right) - relevance(left) || left.name.localeCompare(right.name));
    }

    return res.json({
      categories,
      skills,
      recommendations,
      popular,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
