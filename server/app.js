import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { dbStatus } from './config/db.js'
import authRoutes from './routes/authRoutes.js'
import sessionRoutes from './routes/sessionRoutes.js'
import goalRoutes from './routes/goalRoutes.js'
import subjectRoutes from './routes/subjectRoutes.js'
import taskRoutes from './routes/taskRoutes.js'
import analyticsRoutes from './routes/analyticsRoutes.js'
import userRoutes from './routes/userRoutes.js'
import gamificationRoutes from './routes/gamificationRoutes.js'
import notificationRoutes from './routes/notificationRoutes.js'
import reminderRoutes from './routes/reminderRoutes.js'
import { migrate } from './controllers/migrateController.js'
import { protect } from './middleware/authMiddleware.js'
import { notFound, errorHandler } from './middleware/errorMiddleware.js'

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)
  app.disable('x-powered-by')
  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',').map((s) => s.trim()).filter(Boolean)
  if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173',
      'http://localhost:4173', 'http://127.0.0.1:4173')
  }

  app.use(helmet())
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
      return callback(new Error('Not allowed by CORS'))
    },
    credentials: true,
  }))
  app.use(express.json({ limit: '5mb' }))
  app.use(cookieParser())

  app.get('/api/health', (req, res) => {
    res.json({ success: true, status: 'ok', service: 'focusflow-api', database: dbStatus(), environment: process.env.NODE_ENV || 'development', timestamp: new Date().toISOString() })
  })
  app.use('/api/auth', authRoutes)
  app.use('/api/sessions', sessionRoutes)
  app.use('/api/goals', goalRoutes)
  app.use('/api/subjects', subjectRoutes)
  app.use('/api/tasks', taskRoutes)
  app.use('/api/analytics', analyticsRoutes)
  app.use('/api/users', userRoutes)
  app.use('/api/user', userRoutes) // Phase 7 alias; /api/users kept for Phase 6 clients
  app.use('/api/notifications', notificationRoutes)
  app.use('/api/reminders', reminderRoutes)
  app.use('/api', gamificationRoutes) // /streaks, /achievements, /gamification
  app.post('/api/migrate', protect, migrate)

  app.use(notFound)
  app.use(errorHandler)
  return app
}
