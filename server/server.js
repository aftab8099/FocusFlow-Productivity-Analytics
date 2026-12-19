import 'dotenv/config'
import { createApp } from './app.js'
import { connectDB } from './config/db.js'

const PORT = process.env.PORT || 5000
if (!process.env.JWT_SECRET) {
  console.warn('[focusflow] JWT_SECRET not set — login will fail until server/.env is configured.')
}
await connectDB()
createApp().listen(PORT, () => {
  console.log(`[focusflow] API listening on http://localhost:${PORT}`)
})
