import { askGemini } from '../services/geminiService.js'

export const sendMessage = async (req, res) => {
  // [FLOW-FIX]: Extract message and optional conversation history from request body
  const { message, history } = req.body

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message is required' })
  }

  try {
    // [FLOW-FIX]: Pass conversation history to askGemini with backward-compatible array fallback
    const result = await askGemini(message.trim(), Array.isArray(history) ? history : [])
    res.json(result)
  } catch (err) {
    console.error('Gemini error:', err.message)
    const status = err.status === 429 ? 429 : 502
    const error =
      status === 429
        ? 'Too many requests right now. Please wait a minute and try again.'
        : 'The AI service failed. Please try again.'
    res.status(status).json({ error })
  }
}