import { Router } from 'express'
import { body } from 'express-validator'
import { listTasks, createTask, updateTask, deleteTask } from '../controllers/taskController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'

const router = Router()
router.use(protect)
const taskRules = [
  body('title').trim().notEmpty().withMessage('Task title is required.'),
  body('dueDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Due date must be YYYY-MM-DD.'),
]
router.route('/').get(listTasks).post(taskRules, validate, createTask)
const updateRules = [
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty.'),
  body('dueDate').optional().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD.'),
]
router.route('/:id').put(updateRules, validate, updateTask).delete(deleteTask)
export default router
