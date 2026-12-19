import { Router } from 'express'
import { body } from 'express-validator'
import {
  changePassword, getPreferences, getProfile, updatePreferences, updateProfile,
} from '../controllers/userController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'
import { isValidTimezone } from '../utils/gamification.js'

// Mounted at BOTH /api/user (Phase 7 prompt) and /api/users (Phase 6).
const router = Router()
router.use(protect)

router.route('/profile')
  .get(getProfile)
  .put([
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty.').isLength({ max: 80 }),
    body('email').optional().isEmail().withMessage('Enter a valid email address.'),
    body('avatar').optional().isString().trim().notEmpty().isLength({ max: 60 }),
  ], validate, updateProfile)

router.put('/change-password', [
  body('currentPassword').custom((value, { req }) => {
    if (!(value ?? req.body.current)) throw new Error('Current password is required.')
    return true
  }),
  body('newPassword').custom((value, { req }) => {
    const next = value ?? req.body.new
    if (!next || String(next).length < 8) {
      throw new Error('New password must be at least 8 characters.')
    }
    return true
  }),
], validate, changePassword)

router.route('/preferences')
  .get(getPreferences)
  .put([
    body('timezone').optional().custom((tz) => isValidTimezone(tz))
      .withMessage('timezone must be a valid IANA timezone.'),
    body('theme').optional().isIn(['light', 'dark', 'system'])
      .withMessage('theme must be light, dark or system.'),
    body('accentColor').optional().matches(/^#[0-9a-fA-F]{3,8}$/)
      .withMessage('accentColor must be a hex color.'),
    body('dailyStudyTarget').optional().isInt({ min: 1, max: 1440 })
      .withMessage('dailyStudyTarget must be 1-1440 minutes.'),
    body('timerPreferences.focus').optional().isInt({ min: 1, max: 240 }),
    body('timerPreferences.shortBreak').optional().isInt({ min: 1, max: 120 }),
    body('timerPreferences.longBreak').optional().isInt({ min: 1, max: 120 }),
    body('timerPreferences.longBreakInterval').optional().isInt({ min: 1, max: 12 }),
    body('notificationPreferences.master').optional().isBoolean(),
    body('notificationPreferences.studyReminders').optional().isBoolean(),
    body('notificationPreferences.achievements').optional().isBoolean(),
    body('notificationPreferences.goals').optional().isBoolean(),
    body('notificationPreferences.weeklyReport').optional().isBoolean(),
    body('notificationPreferences.browserNotifications').optional().isBoolean(),
    body('preferredSubjects').optional().isArray({ max: 50 })
      .custom((arr) => arr.every((s) => typeof s === 'string'))
      .withMessage('preferredSubjects must be an array of strings.'),
    body('dateFormat').optional()
      .isIn(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD-MM-YYYY', 'MM-DD-YYYY', 'DD MMM YYYY'])
      .withMessage('Unknown dateFormat.'),
    body('clockFormat').optional().isIn(['12h', '24h'])
      .withMessage('clockFormat must be 12h or 24h.'),
    body('avatar').optional().isString().trim().notEmpty().isLength({ max: 60 }),
  ], validate, updatePreferences)

export default router
