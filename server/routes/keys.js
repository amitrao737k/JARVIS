import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import {
  fetchKeysStatus,
  storeApiKey,
  removeApiKey,
} from '../controllers/keysController.js'

// [FULLSTACK-WIRE]: JWT-protected routes for user API key vault status and management
const router = Router()

router.use(requireAuth)
router.get('/status', fetchKeysStatus)
router.post('/', storeApiKey)
router.delete('/:provider', removeApiKey)

export default router
