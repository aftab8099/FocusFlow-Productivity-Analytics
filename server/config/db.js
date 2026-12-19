import mongoose from 'mongoose'

export async function connectDB() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    console.warn('[focusflow] MONGODB_URI not set — API runs without database (guest mode still works).')
    return false
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 })
    console.log('[focusflow] MongoDB connected')
    return true
  } catch (err) {
    console.error('[focusflow] MongoDB connection failed:', err.message)
    return false
  }
}

export function dbStatus() {
  if (!process.env.MONGODB_URI) return 'not_configured'
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
}
