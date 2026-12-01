import {
  isValidProvider,
  getKeysStatus,
  saveUserApiKey,
  deleteUserApiKey,
} from '../services/keysService.js'

// [FULLSTACK-WIRE]: Controllers for GET /api/keys/status, POST /api/keys, DELETE /api/keys/:provider
export const fetchKeysStatus = async (req, res) => {
  try {
    const status = await getKeysStatus(req.supabase, req.user.id)
    res.json({ keys: status })
  } catch (err) {
    console.error('Keys status error:', err.message)
    res.status(500).json({ error: 'Failed to retrieve API key status.' })
  }
}

export const storeApiKey = async (req, res) => {
  const { provider, apiKey } = req.body || {}

  if (!isValidProvider(provider)) {
    return res.status(400).json({ error: 'Unsupported provider. Use gemini, elevenlabs, or openai.' })
  }

  if (typeof apiKey !== 'string' || apiKey.trim().length < 8) {
    return res.status(400).json({ error: 'API key must be at least 8 characters.' })
  }

  try {
    const result = await saveUserApiKey(req.supabase, req.user.id, provider, apiKey)
    res.json({ key: result })
  } catch (err) {
    console.error('Save API key error:', err.message)
    res.status(500).json({ error: 'Failed to store API key securely.' })
  }
}

export const removeApiKey = async (req, res) => {
  const { provider } = req.params

  if (!isValidProvider(provider)) {
    return res.status(400).json({ error: 'Unsupported provider.' })
  }

  try {
    const result = await deleteUserApiKey(req.supabase, req.user.id, provider)
    res.json({ key: result })
  } catch (err) {
    console.error('Delete API key error:', err.message)
    res.status(500).json({ error: 'Failed to remove API key.' })
  }
}
