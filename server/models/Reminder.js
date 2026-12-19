import mongoose from 'mongoose'

const reminderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, default: '', maxlength: 500 },
  reminderType: {
    type: String,
    enum: ['daily-study', 'break', 'daily-goal', 'weekly-report', 'custom'],
    default: 'daily-study',
  },
  reminderTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ }, // HH:mm in `timezone`
  activeDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] }, // 0=Sunday .. 6=Saturday
  enabled: { type: Boolean, default: true },
  timezone: { type: String, default: 'Asia/Kolkata', maxlength: 64 },
  lastFiredDate: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ }, // date key in `timezone`
}, { timestamps: true })

export default mongoose.model('Reminder', reminderSchema)
