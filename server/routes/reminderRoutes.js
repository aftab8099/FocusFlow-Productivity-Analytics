import { Router } from 'express'
import { body } from 'express-validator'
import {
  createReminder, deleteReminder, listReminders, updateReminder,
} from '../controllers/reminderController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'
import { isValidTimezone } from '../utils/gamification.js'

const router = Router()
router.use(protect)

const sharedRules = [
  body('message').optional().isString().isLength({ max: 500 }),
  body('reminderType').optional()
    .isIn(['daily-study', 'break', 'daily-goal', 'weekly-report', 'custom'])
    .withMessage('Unknown reminder type.'),
  body('activeDays').optional().isArray({ min: 1, max: 7 })
    .withMessage('activeDays must be an array of 1-7 days.')
    .custom((days) => days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6))
    .withMessage('activeDays values must be integers 0 (Sunday) to 6 (Saturday).'),
  body('enabled').optional().isBoolean().withMessage('enabled must be a boolean.'),
  body('timezone').optional().custom((tz) => isValidTimezone(tz))
    .withMessage('timezone must be a valid IANA timezone.'),
]
const timeRule = () => body('reminderTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  .withMessage('reminderTime must be HH:mm (24-hour).')

router.route('/')
  .get(listReminders)
  .post([
    body('title').trim().notEmpty().withMessage('Reminder title is required.').isLength({ max: 120 }),
    timeRule(),
    ...sharedRules,
  ], validate, createReminder)

router.route('/:id')
  .put([
    body('title').optional().trim().notEmpty().withMessage('Reminder title cannot be empty.').isLength({ max: 120 }),
    timeRule().optional(),
    ...sharedRules,
  ], validate, updateReminder)
  .delete(deleteReminder)

export default router
