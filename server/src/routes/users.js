import { Router } from 'express';
import User from '../models/User.js';
import Skill from '../models/Skill.js';
import SkillCategory from '../models/SkillCategory.js';
import { protect } from '../middleware/auth.js';

const router = Router();
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const availabilityRank = { Available: 0, Busy: 1, Unavailable: 2 };

router.get('/skills', protect, async (req, res, next) => {
  try {
    const query = String(req.query.q || '').trim();
    const skill = String(req.query.skill || '').trim();
    const category = String(req.query.category || '').trim();
    const area = String(req.query.area || 'local');
    const neighbourhood = String(req.query.neighbourhood || '').trim();
    const availability = String(req.query.availability || '').trim();

    if (query.length > 80 || skill.length > 80 || category.length > 60 || neighbourhood.length > 120) {
      return res.status(400).json({ message: 'Search filters exceed their maximum length' });
    }
    if (!['local', 'all'].includes(area)) {
      return res.status(400).json({ message: 'Area must be local or all' });
    }
    if (availability && !['Available', 'Busy', 'Unavailable'].includes(availability)) {
      return res.status(400).json({ message: 'Select a valid availability filter' });
    }

    const filter = {
      active: true,
      _id: { $ne: req.user._id },
    };
    if (neighbourhood) {
      filter.neighbourhood = new RegExp(`^${escapeRegex(neighbourhood)}$`, 'i');
    } else if (area !== 'all') {
      filter.neighbourhood = req.user.neighbourhood;
    }
    if (availability) filter.availability = availability;

    const conditions = [];
    if (skill) {
      const exactSkill = new RegExp(`^${escapeRegex(skill)}$`, 'i');
      conditions.push({
        $or: [
          { skills: { $elemMatch: { $regex: exactSkill } } },
          { 'skillDetails.name': exactSkill },
        ],
      });
    }

    if (category) {
      const categoryPattern = new RegExp(`^${escapeRegex(category)}$`, 'i');
      const categoryDoc = await SkillCategory.findOne({
        active: true,
        $or: [{ slug: category }, { name: categoryPattern }],
      }).select('_id name').lean();
      const categorySkills = categoryDoc
        ? await Skill.find({ active: true, category: categoryDoc._id }).select('name').lean()
        : [];
      const skillPatterns = categorySkills.map(item => new RegExp(`^${escapeRegex(item.name)}$`, 'i'));
      conditions.push({
        $or: [
          { 'skillDetails.category': categoryPattern },
          ...(skillPatterns.length ? [
            { 'skillDetails.name': { $in: skillPatterns } },
            { skills: { $in: skillPatterns } },
          ] : []),
        ],
      });
    }

    let matchedCatalogSkills = [];
    if (query) {
      const queryPattern = new RegExp(escapeRegex(query), 'i');
      matchedCatalogSkills = await Skill.find({
        active: true,
        $or: [{ name: queryPattern }, { keywords: queryPattern }],
      }).select('name').limit(30).lean();
      const searchTerms = [...new Set([query, ...matchedCatalogSkills.map(item => item.name)])];
      const searchPatterns = searchTerms.map(term => new RegExp(escapeRegex(term), 'i'));
      conditions.push({
        $or: [
          { name: queryPattern },
          { profession: queryPattern },
          { description: queryPattern },
          { 'skillDetails.name': { $in: searchPatterns } },
          { 'skillDetails.description': queryPattern },
          { skills: { $in: searchPatterns } },
        ],
      });
    }
    if (conditions.length) filter.$and = conditions;

    const users = await User.find(filter)
      .select('name neighbourhood city profession description skills skillDetails experience availability verified ratingAverage ratingCount createdAt')
      .limit(100)
      .lean();

    const normalizedTerms = [query, ...matchedCatalogSkills.map(item => item.name)]
      .filter(Boolean)
      .map(term => term.toLocaleLowerCase());
    const skillRelevance = user => (user.skillDetails || []).reduce((score, item) => {
      const name = item.name.toLocaleLowerCase();
      if (normalizedTerms.some(term => name === term)) return Math.max(score, 2);
      if (normalizedTerms.some(term => name.includes(term))) return Math.max(score, 1);
      return score;
    }, 0);

    users.sort((left, right) => (
      skillRelevance(right) - skillRelevance(left)
      || availabilityRank[left.availability] - availabilityRank[right.availability]
      || right.ratingAverage - left.ratingAverage
      || right.ratingCount - left.ratingCount
    ));

    return res.json({
      users,
      neighbourhood: neighbourhood || (area === 'local' ? req.user.neighbourhood : null),
      area,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', protect, async (req, res, next) => {
  try {
    const area = String(req.query.area || 'local');
    const neighbourhood = String(req.query.neighbourhood || '').trim();
    if (!['local', 'all'].includes(area)) {
      return res.status(400).json({ message: 'Area must be local or all' });
    }
    if (neighbourhood.length > 120) {
      return res.status(400).json({ message: 'Neighbourhood must be 120 characters or fewer' });
    }
    const filter = { _id: req.params.id, active: true };
    if (neighbourhood) {
      filter.neighbourhood = new RegExp(`^${escapeRegex(neighbourhood)}$`, 'i');
    } else if (area !== 'all') {
      filter.neighbourhood = req.user.neighbourhood;
    }
    const user = await User.findOne({
      ...filter,
    }).select('name neighbourhood city profession description profileImage skills skillDetails experience availability verified ratingAverage ratingCount');
    if (!user) return res.status(404).json({ message: 'Neighbour not found' });
    return res.json({ user });
  } catch (error) {
    return next(error);
  }
});

export default router;
