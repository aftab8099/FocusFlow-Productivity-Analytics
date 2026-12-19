import { Router } from 'express'
import { body } from 'express-validator'
import {
  listSessions, createSession, getSession, updateSession, deleteSession, clearSessions,
} from '../controllers/sessionController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'

const router = Router()
router.use(protect)
router.route('/')
  .get(listSessions)
  .post([
    body('endedAt').optional().isISO8601().withMessage('endedAt must be a valid timestamp.'),
    body('actualDurationMs').optional().isNumeric().withMessage('actualDurationMs must be a number.'),
  ], validate, createSession)
  .delete(clearSessions)
router.route('/:id').get(getSession).put(updateSession).delete(deleteSession)
export default router
