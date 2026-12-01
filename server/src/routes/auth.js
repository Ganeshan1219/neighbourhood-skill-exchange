import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User, { LEGACY_SKILL_CATEGORIES } from '../models/User.js';
import Skill from '../models/Skill.js';
import SkillCategory from '../models/SkillCategory.js';
import { protect } from '../middleware/auth.js';

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const availabilityOptions = ['Available', 'Busy', 'Unavailable'];
const experienceOptions = ['Beginner', 'Intermediate', 'Experienced', 'Professional'];
const contactOptions = ['In-app', 'Phone', 'Email'];
const phonePattern = /^\+?[0-9().\-\s]{5,30}$/;
const maxProfileImageBytes = 512 * 1024;
const safe = user => ({
  id: user._id,
  name: user.name,
  email: user.email,
  profileImage: user.profileImage,
  phone: user.phone,
  neighbourhood: user.neighbourhood,
  city: user.city,
  addressHint: user.addressHint,
  profession: user.profession,
  description: user.description,
  skills: user.skills,
  skillDetails: user.skillDetails,
  experience: user.experience,
  availability: user.availability,
  contactPreference: user.contactPreference,
  role: user.role,
  verified: user.verified,
  ratingAverage: user.ratingAverage,
  ratingCount: user.ratingCount,
});

function tokenFor(id) {
  return jwt.sign({ id: String(id) }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function validateCredentials(email, password) {
  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    return 'A valid email address is required';
  }
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters';
  }
  return null;
}

function validateProfileImage(value) {
  if (typeof value !== 'string') return 'Profile image must be a supported image';
  if (!value) return null;
  if (value.length > 700000) return 'Profile image must be 512 KB or smaller';

  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return 'Profile image must be a PNG, JPEG or WebP image';

  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > maxProfileImageBytes) return 'Profile image must be 512 KB or smaller';

  const isPng = match[1] === 'png' && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  const isJpeg = match[1] === 'jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isWebp = match[1] === 'webp'
    && bytes.toString('ascii', 0, 4) === 'RIFF'
    && bytes.toString('ascii', 8, 12) === 'WEBP';
  return isPng || isJpeg || isWebp ? null : 'Profile image content does not match its file type';
}

async function normalizeSkills(body, user) {
  if (body.skills === undefined && body.skillDetails === undefined) return null;

  let details;
  let submittedDetailNames;
  if (body.skillDetails !== undefined) {
    if (!Array.isArray(body.skillDetails) || body.skillDetails.length > 30) {
      return { error: 'Provide no more than 30 skills' };
    }
    const entries = [];
    for (const item of body.skillDetails) {
      if (!item || typeof item.name !== 'string') return { error: 'Each skill needs a name and category' };
      const name = item.name.trim();
      if (!name || name.length > 80) return { error: 'Skill names must be 1–80 characters' };
      if (item.skillId && !mongoose.isValidObjectId(item.skillId)) {
        return { error: 'Select a valid catalogue skill' };
      }
      if (item.category !== undefined && (typeof item.category !== 'string' || item.category.trim().length > 60)) {
        return { error: 'Skill category must be 60 characters or fewer' };
      }
      if (item.description !== undefined && (typeof item.description !== 'string' || item.description.trim().length > 500)) {
        return { error: 'Skill description must be 500 characters or fewer' };
      }
      if (item.experience !== undefined && !experienceOptions.includes(item.experience)) {
        return { error: 'Select a valid skill experience level' };
      }
      entries.push({ ...item, name });
    }
    submittedDetailNames = entries.map(item => item.name);

    const skillIds = [...new Set(entries.filter(item => item.skillId).map(item => String(item.skillId)))];
    const catalogSkills = skillIds.length
      ? await Skill.find({ _id: { $in: skillIds } }).populate('category', 'name').lean()
      : [];
    const catalogById = new Map(catalogSkills.map(skill => [String(skill._id), skill]));
    const categories = await SkillCategory.find({ active: true }).select('name').lean();
    const allowedCategories = new Set([
      ...categories.map(category => category.name),
      ...LEGACY_SKILL_CATEGORIES,
      'Other',
      ...(user.skillDetails || []).map(skill => skill.category),
    ]);

    details = [];
    for (const item of entries) {
      const previous = (user.skillDetails || []).find(
        skill => skill.name.toLocaleLowerCase() === item.name.toLocaleLowerCase(),
      );
      if (item.skillId) {
        const catalogSkill = catalogById.get(String(item.skillId));
        if (!catalogSkill || !catalogSkill.category) return { error: 'Selected catalogue skill was not found' };
        details.push({
          skillId: catalogSkill._id,
          name: catalogSkill.name,
          category: catalogSkill.category.name,
          description: item.description?.trim() ?? previous?.description ?? '',
          experience: item.experience ?? previous?.experience ?? user.experience ?? 'Beginner',
          custom: false,
        });
        continue;
      }

      const category = item.category?.trim() || previous?.category || 'Other';
      if (!allowedCategories.has(category)) return { error: 'Select a valid skill category' };
      details.push({
        skillId: null,
        name: item.name,
        category,
        description: item.description?.trim() ?? previous?.description ?? '',
        experience: item.experience ?? previous?.experience ?? user.experience ?? 'Beginner',
        custom: true,
      });
    }
  }

  let names;
  if (body.skills !== undefined) {
    if (!Array.isArray(body.skills) || body.skills.length > 30) {
      return { error: 'Provide no more than 30 skills' };
    }
    names = [];
    for (const value of body.skills) {
      if (typeof value !== 'string') return { error: 'Skill names must be text' };
      const name = value.trim();
      if (!name || name.length > 80) return { error: 'Skill names must be 1–80 characters' };
      names.push(name);
    }
  } else {
    names = details.map(skill => skill.name);
  }

  const nameKeys = names.map(name => name.toLocaleLowerCase());
  if (new Set(nameKeys).size !== nameKeys.length) return { error: 'Skill names must be unique' };

  if (!details) {
    const previousSkills = new Map((user.skillDetails || []).map(skill => [skill.name.toLocaleLowerCase(), skill]));
    details = names.map(name => {
      const previous = previousSkills.get(name.toLocaleLowerCase());
      return {
        skillId: previous?.skillId || null,
        name,
        category: previous?.category || 'Other',
        description: previous?.description || '',
        experience: previous?.experience || user.experience || 'Beginner',
        custom: previous?.custom ?? !previous?.skillId,
      };
    });
  } else {
    if (details.length !== names.length
      || submittedDetailNames.some((name, index) => name.toLocaleLowerCase() !== nameKeys[index])) {
      return { error: 'Skills and skill details must contain the same names in the same order' };
    }
    names = details.map(skill => skill.name);
  }

  return { skills: names, skillDetails: details };
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, neighbourhood } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) {
      return res.status(400).json({ message: 'Name is required and must be 80 characters or fewer' });
    }
    if (typeof neighbourhood !== 'string' || !neighbourhood.trim()) {
      return res.status(400).json({ message: 'Neighbourhood is required' });
    }
    const validationError = validateCredentials(email, password);
    if (validationError) return res.status(400).json({ message: validationError });

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      neighbourhood: neighbourhood.trim(),
      role: 'user',
    });
    return res.status(201).json({ token: tokenFor(user._id), user: safe(user) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'Email already registered' });
    }
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const validationError = validateCredentials(email, password);
    if (validationError) return res.status(400).json({ message: validationError });

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user || !user.active || !await bcrypt.compare(password, user.password)) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    return res.json({ token: tokenFor(user._id), user: safe(user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', protect, (req, res) => res.json({ user: safe(req.user) }));

router.put('/me', protect, async (req, res, next) => {
  try {
    const body = req.body || {};
    const stringFields = {
      name: { max: 80, required: true },
      phone: { max: 30 },
      neighbourhood: { max: 120, required: true },
      city: { max: 100 },
      addressHint: { max: 200 },
      profession: { max: 100 },
      description: { max: 500 },
    };

    for (const [field, rules] of Object.entries(stringFields)) {
      if (body[field] === undefined) continue;
      if (typeof body[field] !== 'string') {
        return res.status(400).json({ message: `${field} must be text` });
      }
      const value = body[field].trim();
      if ((rules.required && !value) || value.length > rules.max) {
        return res.status(400).json({ message: `${field} is required and must be ${rules.max} characters or fewer` });
      }
      if (field === 'phone' && value && !phonePattern.test(value)) {
        return res.status(400).json({ message: 'Phone number format is invalid' });
      }
      req.user[field] = value;
    }

    if (body.experience !== undefined) {
      if (!experienceOptions.includes(body.experience)) {
        return res.status(400).json({ message: 'Select a valid experience level' });
      }
      req.user.experience = body.experience;
    }
    if (body.availability !== undefined) {
      if (!availabilityOptions.includes(body.availability)) {
        return res.status(400).json({ message: 'Select a valid availability status' });
      }
      req.user.availability = body.availability;
    }
    if (body.contactPreference !== undefined) {
      if (!contactOptions.includes(body.contactPreference)) {
        return res.status(400).json({ message: 'Select a valid contact preference' });
      }
      req.user.contactPreference = body.contactPreference;
    }
    if (body.profileImage !== undefined) {
      const imageError = validateProfileImage(body.profileImage);
      if (imageError) return res.status(400).json({ message: imageError });
      req.user.profileImage = body.profileImage;
    }

    const normalizedSkills = await normalizeSkills(body, req.user);
    if (normalizedSkills?.error) return res.status(400).json({ message: normalizedSkills.error });
    if (normalizedSkills) {
      req.user.skills = normalizedSkills.skills;
      req.user.skillDetails = normalizedSkills.skillDetails;
    }

    await req.user.save();
    return res.json({ user: safe(req.user) });
  } catch (error) {
    return next(error);
  }
});

export default router;
