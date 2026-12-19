import mongoose from 'mongoose'

const goalSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  clientId: { type: String, trim: true, maxlength: 160 },
  title: { type: String, required: true, trim: true, maxlength: 90 },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
  subjectClientId: { type: String, default: null, maxlength: 120 },
  targetMinutes: { type: Number, required: true, min: 1, max: 1440 },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  description: { type: String, default: '', maxlength: 300 },
}, { timestamps: true })

goalSchema.index({ user: 1, clientId: 1 }, { unique: true, sparse: true })
goalSchema.index({ user: 1, date: 1 })

export default mongoose.model('Goal', goalSchema)
