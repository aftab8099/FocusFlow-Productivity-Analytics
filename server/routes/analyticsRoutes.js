import { Router } from 'express'
import {
  overview, trends, subjectsAnalytics, heatmap, productivity,
} from '../controllers/analyticsController.js'
import { protect } from '../middleware/authMiddleware.js'

const router = Router()
router.use(protect)
router.get('/overview', overview)
router.get('/trends', trends)
router.get('/subjects', subjectsAnalytics)
router.get('/heatmap', heatmap)
router.get('/productivity', productivity)
export default router
