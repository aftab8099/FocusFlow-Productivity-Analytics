import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
  avatar: { type: String, default: 'default', maxlength: 60 }, // preset id
  password: { type: String, required: true, select: false },
}, { timestamps: true })

export default mongoose.model('User', userSchema)
