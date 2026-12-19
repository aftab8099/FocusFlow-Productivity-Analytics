import { Router } from 'express'
import { body } from 'express-validator'
import { rateLimit } from 'express-rate-limit'
import { register, login, logout, me } from '../controllers/authController.js'
import { protect } from '../middleware/authMiddleware.js'
import { validate } from '../middleware/errorMiddleware.js'

const router = Router()
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 100, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' },
})

router.post('/register', authLimiter, [
  body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 80 }),
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== undefined && value !== req.body.password) throw new Error('Passwords do not match.')
    return true
  }),
], validate, register)

router.post('/login', authLimiter, [
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.'),
], validate, login)

router.post('/logout', logout)
router.get('/me', protect, me)
export default router
