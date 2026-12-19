import mongoose from 'mongoose'

// Cached totals. Source of truth for XP is the append-only XpReward ledger;
// totalXP here is always rewritten as the ledger sum during reward sync.
const userGamificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  totalXP: { type: Number, default: 0, min: 0 },
  currentLevel: { type: Number, default: 1, min: 1, max: 6 },
}, { timestamps: true })

export default mongoose.model('UserGamification', userGamificationSchema)
