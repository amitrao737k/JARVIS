import { Router } from 'express'
import { sendMessage, streamMessage } from '../controllers/chatController.js'

const router = Router()

router.post('/', sendMessage)
// [JARVIS-V2-COCKPIT]: Ultra-fast SSE streaming endpoint
router.post('/stream', streamMessage)

export default router