import crypto from 'crypto'

// [FULLSTACK-WIRE]: Encrypt user API keys at rest and return only masked hints (never raw keys)
const SUPPORTED_PROVIDERS = ['gemini', 'elevenlabs', 'openai']

function getEncryptionKey() {
  const secret =
    process.env.KEYS_ENCRYPTION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.GEMINI_API_KEY ||
    'jarvis-local-dev-vault-key'
  return crypto.scryptSync(secret, 'jarvis-api-keys-salt', 32)
}

function encryptApiKey(plainText) {
  const iv = crypto.randomBytes(12)
  const key = getEncryptionKey()
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`
}

function buildHint(apiKey) {
  const trimmed = apiKey.trim()
  const tail = trimmed.slice(-4)
  return `••••${tail}`
}

export function isValidProvider(provider) {
  return SUPPORTED_PROVIDERS.includes(provider)
}

export async function getKeysStatus(supabase, userId) {
  const { data, error } = await supabase
    .from('user_api_keys')
    .select('provider, key_hint, updated_at')
    .eq('user_id', userId)

  if (error) throw error

  const map = {}
  for (const provider of SUPPORTED_PROVIDERS) {
    map[provider] = { provider, connected: false, hint: null, updatedAt: null }
  }

  for (const row of data || []) {
    if (map[row.provider]) {
      map[row.provider] = {
        provider: row.provider,
        connected: true,
        hint: row.key_hint || '••••',
        updatedAt: row.updated_at || null,
      }
    }
  }

  return map
}

export async function saveUserApiKey(supabase, userId, provider, apiKey) {
  const encryptedKey = encryptApiKey(apiKey.trim())
  const keyHint = buildHint(apiKey)
  const updatedAt = new Date().toISOString()

  const { error } = await supabase
    .from('user_api_keys')
    .upsert(
      {
        user_id: userId,
        provider,
        encrypted_key: encryptedKey,
        key_hint: keyHint,
        updated_at: updatedAt,
      },
      { onConflict: 'user_id,provider' }
    )

  if (error) throw error

  return {
    provider,
    connected: true,
    hint: keyHint,
    updatedAt,
  }
}

export async function deleteUserApiKey(supabase, userId, provider) {
  const { error } = await supabase
    .from('user_api_keys')
    .delete()
    .eq('user_id', userId)
    .eq('provider', provider)

  if (error) throw error

  return {
    provider,
    connected: false,
    hint: null,
    updatedAt: null,
  }
}
