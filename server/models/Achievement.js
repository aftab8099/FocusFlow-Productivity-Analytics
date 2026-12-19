import mongoose from 'mongoose'

// One row per unlocked achievement. Progress for locked ones is derived
// live by utils/gamification.js; only the unlock event is stored.
const achievementSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  achievementId: { type: String, required: true, maxlength: 60 },
  unlockedAt: { type: Date, default: Date.now },
}, { timestamps: true })

achievementSchema.index({ user: 1, achievementId: 1 }, { unique: true })

export default mongoose.model('Achievement', achievementSchema)
