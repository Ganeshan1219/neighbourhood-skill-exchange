import mongoose from 'mongoose';

const skillSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'SkillCategory', required: true, index: true },
  description: { type: String, default: '', trim: true, maxlength: 300 },
  keywords: [{ type: String, trim: true, lowercase: true, maxlength: 80 }],
  icon: { type: String, default: 'Sparkles', trim: true, maxlength: 40 },
  active: { type: Boolean, default: true, index: true },
  featured: { type: Boolean, default: false, index: true },
  popular: { type: Boolean, default: false, index: true },
  seeded: { type: Boolean, default: false },
}, { timestamps: true });

skillSchema.index({ category: 1, active: 1, name: 1 });
skillSchema.index({ name: 'text', keywords: 'text', description: 'text' });

export default mongoose.model('Skill', skillSchema);
