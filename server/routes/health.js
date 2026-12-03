// [STABILITY-FIX]: Removed unused deprecated "constants" import
// [JARVIS-V2-FINAL-DEPLOY]: Expose macHost & platform capability so frontend auto-switches between macOS Host and Universal Browser mode
import { Router } from 'express'

const router = Router()

router.get('/', (req, res) => {
  res.json({
    ok: true,
    message: 'jarvis server is running',
    macHost: process.platform === 'darwin',
    platform: process.platform,
    version: '2.0.0',
  })
})

export default router
