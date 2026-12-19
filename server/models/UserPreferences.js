import mongoose from 'mongoose'

const userPreferencesSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  timezone: { type: String, default: 'Asia/Kolkata', maxlength: 64 },
  theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
  accentColor: { type: String, default: '#4f46e5', maxlength: 20 },
  dailyStudyTarget: { type: Number, default: 120, min: 1, max: 1440 }, // minutes
  timerPreferences: {
    focus: { type: Number, default: 25, min: 1, max: 240 }, // minutes
    shortBreak: { type: Number, default: 5, min: 1, max: 120 },
    longBreak: { type: Number, default: 15, min: 1, max: 120 },
    longBreakInterval: { type: Number, default: 4, min: 1, max: 12 },
  },
  notificationPreferences: {
    master: { type: Boolean, default: true },
    studyReminders: { type: Boolean, default: true },
    achievements: { type: Boolean, default: true },
    goals: { type: Boolean, default: true },
    weeklyReport: { type: Boolean, default: true },
    browserNotifications: { type: Boolean, default: false },
  },
  preferredSubjects: { type: [String], default: [] },
  dateFormat: { type: String, default: 'DD/MM/YYYY', maxlength: 20 },
  clockFormat: { type: String, enum: ['12h', '24h'], default: '12h' },
  avatar: { type: String, default: 'default', maxlength: 60 }, // preset id, mirrored on User
}, { timestamps: true })

export default mongoose.model('UserPreferences', userPreferencesSchema)
