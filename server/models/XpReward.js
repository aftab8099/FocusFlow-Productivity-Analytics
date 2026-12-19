import mongoose from 'mongoose'

// Append-only XP ledger. rewardKey is deterministic (e.g. "session:<id>"),
// so re-syncing can never double-award, and deleting a session never
// claws XP back — the row stays.
const xpRewardSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  rewardKey: { type: String, required: true, maxlength: 220 },
  xp: { type: Number, required: true },
  reason: { type: String, default: '', maxlength: 200 },
  earnedAt: { type: Date, default: Date.now },
}, { timestamps: true })

xpRewardSchema.index({ user: 1, rewardKey: 1 }, { unique: true })

export default mongoose.model('XpReward', xpRewardSchema)
