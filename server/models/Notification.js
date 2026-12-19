import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxlength: 160 },
  message: { type: String, default: '', maxlength: 500 },
  type: {
    type: String,
    enum: ['achievement', 'level', 'streak', 'goal', 'task', 'weekly-report', 'reminder', 'session', 'system'],
    default: 'system',
    index: true,
  },
  read: { type: Boolean, default: false, index: true },
  relatedEntityId: { type: String, default: null, maxlength: 220 },
  dedupeKey: { type: String, maxlength: 260 },
  // Soft delete: the row (and its dedupeKey) survives so reward sync does
  // not resurrect a notification the user deleted. Lists exclude these.
  deletedAt: { type: Date, default: null },
}, { timestamps: true })

// Sparse: notifications without a dedupeKey never collide.
notificationSchema.index({ user: 1, dedupeKey: 1 }, { unique: true, sparse: true })
notificationSchema.index({ user: 1, createdAt: -1 })

export default mongoose.model('Notification', notificationSchema)
