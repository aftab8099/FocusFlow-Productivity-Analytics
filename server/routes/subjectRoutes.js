import { Router } from 'express'
import { body } from 'express-validator'
import {
  listSubjects, createSubject, updateSubject, deleteSubject,
} from '../controllers/subjectController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'

const router = Router()
router.use(protect)
router.route('/')
  .get(listSubjects)
  .post([body('name').trim().notEmpty().withMessage('Subject name is required.')], validate, createSubject)
router.route('/:id').put(updateSubject).delete(deleteSubject)
export default router
