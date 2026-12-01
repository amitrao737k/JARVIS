// [STABILITY-FIX]: Removed unused deprecated "constants" import
import { Router } from "express";

const router = Router()

router.get('/', (req, res) => {
    res.json({ ok: true, message: 'jarvis server is running' })
})

export default router