import { Router } from 'express'
import { query } from 'express-validator'
import {
  deleteNotification, listNotifications, markAllNotificationsRead, markNotificationRead,
} from '../controllers/notificationController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'

const router = Router()
router.use(protect)

router.get('/', [
  query('type').optional().isIn(['achievement', 'level', 'streak', 'goal', 'task', 'weekly-report', 'reminder', 'session', 'system'])
    .withMessage('Unknown notification type.'),
  query('unread').optional().isIn(['true', 'false', '1', '0'])
    .withMessage('unread must be true or false.'),
], validate, listNotifications)
// Must precede /:id so "read-all" is not treated as an id.
router.patch('/read-all', markAllNotificationsRead)
router.patch('/:id/read', markNotificationRead)
router.delete('/:id', deleteNotification)

export default router
