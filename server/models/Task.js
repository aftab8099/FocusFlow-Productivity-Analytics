import mongoose from 'mongoose'

const taskSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  clientId: { type: String, trim: true, maxlength: 160 },
  title: { type: String, required: true, trim: true, maxlength: 90 },
  description: { type: String, default: '', maxlength: 300 },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
  subjectClientId: { type: String, default: null, maxlength: 120 },
  status: { type: String, enum: ['Pending', 'In Progress', 'Completed'], default: 'Pending' },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  dueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
  completedAt: { type: Date, default: null },
}, { timestamps: true })

taskSchema.index({ user: 1, clientId: 1 }, { unique: true, sparse: true })
taskSchema.index({ user: 1, dueDate: 1 })

export default mongoose.model('Task', taskSchema)
