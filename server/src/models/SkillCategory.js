import mongoose from 'mongoose';

const skillCategorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '', trim: true, maxlength: 240 },
  icon: { type: String, default: 'Sparkles', trim: true, maxlength: 40 },
  order: { type: Number, default: 0, min: 0, max: 999 },
  active: { type: Boolean, default: true },
}, { timestamps: true });

skillCategorySchema.index({ active: 1, order: 1, name: 1 });

export default mongoose.model('SkillCategory', skillCategorySchema);
