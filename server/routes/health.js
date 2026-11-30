import exp from "constants";
import { Router } from "express";

const router = Router()

router.get('/', (req, res) => {
    res.json({ ok: true, message: 'jarvis server is running' })
})

export default router