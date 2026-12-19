import { Router } from 'express'
import { query } from 'express-validator'
import {
  getAchievements, getAchievementProgress, getGamification, getStreakCalendar, getStreaks,
} from '../controllers/gamificationController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'

// Mounted at /api (paths are /streaks, /achievements, /gamification).
const router = Router()
router.use(protect)

const daysRule = query('days').optional().isInt({ min: 1, max: 366 })
  .withMessage('days must be an integer between 1 and 366.')

router.get('/streaks', daysRule, validate, getStreaks)
router.get('/streaks/calendar', daysRule, validate, getStreakCalendar)
router.get('/achievements', getAchievements)
router.get('/achievements/progress', getAchievementProgress)
router.get('/gamification', getGamification) // personal only — no leaderboard

export default router
