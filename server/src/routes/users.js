import { Router } from 'express';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';

const router = Router();
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/skills', protect, async (req, res) => {
  const { q, category, availability } = req.query;
  const filter = {
    neighbourhood: req.user.neighbourhood,
    active: true,
    _id: { $ne: req.user._id },
  };
  if (category) {
    const categoryPattern = new RegExp(escapeRegex(String(category)), 'i');
    filter.$or = [
      { profession: categoryPattern },
      { skills: { $elemMatch: { $regex: categoryPattern } } },
      { skillDetails: { $elemMatch: { category: categoryPattern } } },
    ];
  }
  if (q) {
    const searchPattern = new RegExp(escapeRegex(String(q)), 'i');
    filter.$and = [
      ...(filter.$and || []),
      { $or: [
        { name: searchPattern },
        { profession: searchPattern },
        { skills: { $elemMatch: { $regex: searchPattern } } },
        { 'skillDetails.name': searchPattern },
      ] },
    ];
  }
  if (availability && ['Available', 'Busy', 'Unavailable'].includes(String(availability))) {
    filter.availability = availability;
  }

  const users = await User.find(filter)
    .select('name neighbourhood city profession description skills skillDetails experience availability verified ratingAverage ratingCount contactPreference createdAt')
    .limit(100);
  return res.json({ users });
});

router.get('/:id', protect, async (req, res) => {
  const user = await User.findOne({
    _id: req.params.id,
    neighbourhood: req.user.neighbourhood,
    active: true,
  }).select('name neighbourhood city profession description profileImage skills skillDetails experience availability verified ratingAverage ratingCount');
  if (!user) return res.status(404).json({ message: 'Neighbour not found' });
  return res.json({ user });
});

export default router;
