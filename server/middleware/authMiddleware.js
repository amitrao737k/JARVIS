import { createClient } from '@supabase/supabase-js'

// [FULLSTACK-WIRE]: Verify Supabase Bearer JWT and attach authenticated user + scoped client to req
export function isServerSupabaseConfigured() {
  return Boolean(
    process.env.SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)
  )
}

export function createUserSupabaseClient(token) {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
  if (!url || !key) return null

  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
}

export async function requireAuth(req, res, next) {
  if (!isServerSupabaseConfigured()) {
    return res.status(503).json({
      error: 'Supabase auth is not configured on the server. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) to server/.env.',
    })
  }

  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Missing Bearer token.' })
  }

  try {
    const supabase = createUserSupabaseClient(token)
    const { data, error } = await supabase.auth.getUser(token)

    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid or expired session token.' })
    }

    req.user = data.user
    req.supabase = supabase
    next()
  } catch (err) {
    console.error('Auth middleware error:', err.message)
    return res.status(401).json({ error: 'Authentication verification failed.' })
  }
}
