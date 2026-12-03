// [JARVIS-V2-COCKPIT]: POST /api/tts route streaming audio/mpeg neural voice bytes
import { Router } from 'express'
import { streamNeuralSpeech } from '../services/ttsService.js'

const router = Router()

router.post('/', async (req, res) => {
  // [JARVIS-V2-FINAL]: Default authoritative male Hindi cadence (+2% rate, -4Hz pitch)
  const { text, lang = 'hi', rate = '+2%', pitch = '-4Hz' } = req.body || {}

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'text is required' })
  }

  const controller = new AbortController()
  req.on('close', () => {
    if (!res.writableEnded) {
      controller.abort()
    }
  })

  try {
    await streamNeuralSpeech({
      text,
      lang,
      rate,
      pitch,
      timeoutMs: 5000,
      res,
      abortSignal: controller.signal,
    })
  } catch (err) {
    if (controller.signal.aborted || res.headersSent) {
      if (!res.writableEnded) res.end()
      return
    }
    const status = err?.status || 502
    console.warn('[JARVIS-V2-COCKPIT] /api/tts fallback required:', err?.message || status)
    res.status(status).json({ error: err?.message || 'Neural TTS unavailable' })
  }
})

export default router
