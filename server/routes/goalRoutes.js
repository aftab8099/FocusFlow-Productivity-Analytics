import { Router } from 'express'
import { body } from 'express-validator'
import { listGoals, createGoal, updateGoal, deleteGoal } from '../controllers/goalController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'

const router = Router()
router.use(protect)
const goalRules = [
  body('title').trim().notEmpty().withMessage('Goal title is required.'),
  body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Goal date must be YYYY-MM-DD.'),
  body('targetMinutes').isNumeric().withMessage('Target duration is required.'),
]
router.route('/').get(listGoals).post(goalRules, validate, createGoal)
const updateRules = [
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty.'),
  body('date').optional().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD.'),
  body('targetMinutes').optional().isNumeric().withMessage('Target duration must be a number.'),
]
router.route('/:id').put(updateRules, validate, updateGoal).delete(deleteGoal)
export default router
