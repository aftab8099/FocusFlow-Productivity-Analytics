import mongoose from 'mongoose'

const subjectSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  clientId: { type: String, trim: true, maxlength: 120 },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  nameNormalized: { type: String, required: true, index: true },
  icon: { type: String, default: 'Target', maxlength: 40 },
  color: { type: String, default: '#4f46e5', maxlength: 20 },
  description: { type: String, default: '', maxlength: 160 },
  active: { type: Boolean, default: true },
}, { timestamps: true })

subjectSchema.index({ user: 1, nameNormalized: 1 }, { unique: true })
subjectSchema.index({ user: 1, clientId: 1 }, { unique: true, sparse: true })

export default mongoose.model('Subject', subjectSchema)
