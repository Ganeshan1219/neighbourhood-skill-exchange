import mongoose from 'mongoose';

export const SKILL_CATEGORIES = [
  'Doctor',
  'Lawyer',
  'Teacher',
  'Electrician',
  'Plumber',
  'Mechanic',
  'Technician',
  'Computer Expert',
  'Other',
];

const skillDetailSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  category: { type: String, enum: SKILL_CATEGORIES, default: 'Other' },
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  profileImage: { type: String, default: '', maxlength: 700000 },
  phone: { type: String, default: '', maxlength: 30 },
  neighbourhood: { type: String, required: true, trim: true, maxlength: 120, index: true },
  city: { type: String, default: '', trim: true, maxlength: 100 },
  addressHint: { type: String, default: '', trim: true, maxlength: 200 },
  profession: { type: String, default: 'Community member', trim: true, maxlength: 100 },
  description: { type: String, default: '', trim: true, maxlength: 500 },
  skills: [{ type: String, trim: true, maxlength: 80 }],
  skillDetails: { type: [skillDetailSchema], default: [] },
  experience: { type: String, default: 'Beginner' },
  availability: { type: String, enum: ['Available', 'Busy', 'Unavailable'], default: 'Available' },
  contactPreference: { type: String, enum: ['In-app', 'Phone', 'Email'], default: 'In-app' },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  verified: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  ratingAverage: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
}, { timestamps: true });

export default mongoose.model('User', userSchema);
