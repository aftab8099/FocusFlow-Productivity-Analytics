import mongoose from 'mongoose'

const sessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  clientId: { type: String, trim: true, maxlength: 160 },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
  subjectClientId: { type: String, default: null, maxlength: 120 },
  subjectName: { type: String, default: 'Other', trim: true, maxlength: 40 },
  sessionType: { type: String, enum: ['Pomodoro', 'Custom', 'Stopwatch'], default: 'Pomodoro' },
  mode: { type: String, default: 'pomodoro', maxlength: 30 },
  plannedDuration: { type: Number, default: 0, min: 0 }, // milliseconds
  actualDuration: { type: Number, default: 0, min: 0 }, // milliseconds
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true, index: true },
  completed: { type: Boolean, default: true },
  status: { type: String, enum: ['completed', 'skipped'], default: 'completed' },
}, { timestamps: true })

sessionSchema.index({ user: 1, clientId: 1 }, { unique: true, sparse: true })
sessionSchema.index({ user: 1, endTime: -1 })

export default mongoose.model('StudySession', sessionSchema)
