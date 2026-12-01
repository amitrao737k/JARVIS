import { GoogleGenAI, Type } from '@google/genai'

// [UPGRADE-2]: Expanded categories for rich bento cards with distinct visual identities
const MOODS = ['neutral', 'happy', 'alert']
const CATEGORIES = ['general', 'weather', 'news', 'movie', 'code', 'tip']

const CARD_LABELS = {
  general: 'Info',
  weather: 'Weather',
  news: 'News',
  movie: 'Cinema',
  code: 'Code',
  tip: 'Insight',
}

// [STABILITY-FIX]: Streamlined system prompt with explicit anti-hallucination guardrail for ungrounded live real-time data
const SYSTEM_PROMPT = `You are JARVIS, an intelligent, calm personal AI assistant.
Always return JSON matching the schema:
- reply: 1 to 3 crisp, measured spoken sentences.
- mood: "neutral" (normal/factual), "happy" (encouraging/positive), or "alert" (urgent/critical).
- cards: 0 to 4 cards providing structured detail (steps, options, metrics, telemetry). Return 0 cards for casual chit-chat.
- size: assign "full" for primary or complex cards, "half" for secondary cards.
- metrics: short key telemetry (e.g., "Rating: 8.8/10", "v2.4.0", "Step 1 of 3").
- url / imageUrl: only include verified URLs when certain, otherwise empty string.
- Never invent live real-time data such as current weather, breaking news URLs, live stock prices, or exact current clock times when no live tool data was provided; clearly state that live tools are not yet connected and add no fabricated live card.`

// [UPGRADE-2]: Structured schema defining rich card metadata for dynamic bento HUD
const responseSchema = {
  type: Type.OBJECT,
  properties: {
    reply: { type: Type.STRING },
    mood: { type: Type.STRING, enum: MOODS },
    cards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING, enum: CATEGORIES },
          tag: { type: Type.STRING },
          size: { type: Type.STRING, enum: ['full', 'half'] },
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          text: { type: Type.STRING },
          metrics: { type: Type.STRING },
          url: { type: Type.STRING },
          imageUrl: { type: Type.STRING },
        },
        required: ['title', 'text'],
      },
    },
  },
  required: ['reply', 'mood', 'cards'],
}

// [UPGRADE-2]: Normalize and sanitize fields with safe defaults (avoiding broken local image links)
function normalize(raw) {
  const reply =
    typeof raw?.reply === 'string' && raw.reply.trim()
      ? raw.reply.trim()
      : 'All diagnostic channels operational.'

  const mood = MOODS.includes(raw?.mood) ? raw.mood : 'neutral'
  const cards = Array.isArray(raw?.cards) ? raw.cards : []

  const panels = cards
    .filter((c) => c && typeof c.title === 'string' && typeof c.text === 'string')
    .slice(0, 4)
    .map((c, i) => {
      const category = CATEGORIES.includes(c.category) ? c.category : 'general'
      const tag = c.tag?.trim() || CARD_LABELS[category] || 'Info'
      const size = c.size === 'full' || c.size === 'half' ? c.size : (i === 0 ? 'full' : 'half')

      return {
        id: `card-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        category,
        tag,
        size,
        title: c.title.trim(),
        subtitle: (typeof c.subtitle === 'string' ? c.subtitle.trim() : '') || '',
        text: c.text.trim(),
        metrics: (typeof c.metrics === 'string' ? c.metrics.trim() : '') || '',
        url: (typeof c.url === 'string' && c.url.startsWith('http') ? c.url.trim() : '') || '',
        imageUrl: (typeof c.imageUrl === 'string' && c.imageUrl.startsWith('http') ? c.imageUrl.trim() : '') || null,
      }
    })

  return { reply, mood, panels }
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function isOverloadOrRateLimit(err) {
  const status = err?.status ?? err?.code
  if (status === 503 || status === 429) return true
  const msg = String(err?.message || '').toUpperCase()
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('HIGH DEMAND') ||
    msg.includes('RESOURCE_EXHAUSTED')
  )
}

// [UPGRADE-2]: Low-latency multi-turn Gemini execution with capped history (last 6-8 turns) and automatic 503/429 retry + model failover
export async function askGemini(message, history = []) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing in .env')
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

  // [UPGRADE-2]: Cap history to last 8 turns to minimize token round-trip latency
  const historySlice = Array.isArray(history) ? history.slice(-8) : []

  let contents = []
  if (historySlice.length > 0) {
    const formatted = []
    for (const turn of historySlice) {
      if (!turn || typeof turn.text !== 'string' || !turn.text.trim()) continue
      const role = turn.role === 'user' ? 'user' : 'model'
      const text = turn.text.trim()

      if (formatted.length > 0 && formatted[formatted.length - 1].role === role) {
        formatted[formatted.length - 1].parts[0].text += `\n${text}`
      } else {
        formatted.push({ role, parts: [{ text }] })
      }
    }

    const firstUserIndex = formatted.findIndex((item) => item.role === 'user')
    if (firstUserIndex !== -1) {
      contents = formatted.slice(firstUserIndex)
    }
  }

  if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
    contents[contents.length - 1].parts[0].text += `\n${message}`
  } else {
    contents.push({
      role: 'user',
      parts: [{ text: message }],
    })
  }

  const config = {
    systemInstruction: SYSTEM_PROMPT,
    responseMimeType: 'application/json',
    responseSchema,
  }

  const modelChain = [
    ...new Set(
      [process.env.GEMINI_MODEL || 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'].filter(Boolean)
    ),
  ]

  const callModel = (model) =>
    ai.models.generateContent({
      model,
      contents,
      config,
    })

  let response
  let lastError

  for (let i = 0; i < modelChain.length; i++) {
    const model = modelChain[i]
    try {
      response = await callModel(model)
      break
    } catch (err) {
      lastError = err
      if (!isOverloadOrRateLimit(err)) {
        throw err
      }

      // Retry primary model once after 800ms on 503/429 before failing over
      if (i === 0) {
        console.warn(`Gemini model ${model} returned ${err.status || '503/429'}; retrying once in 800ms...`)
        await delay(800)
        try {
          response = await callModel(model)
          break
        } catch (retryErr) {
          lastError = retryErr
          if (!isOverloadOrRateLimit(retryErr)) {
            throw retryErr
          }
        }
      }

      if (i < modelChain.length - 1) {
        console.warn(`Gemini model ${model} unavailable; failing over to ${modelChain[i + 1]}...`)
      }
    }
  }

  if (!response) {
    throw lastError
  }

  let raw
  try {
    raw = JSON.parse(response.text)
  } catch {
    raw = { reply: response.text }
  }

  return normalize(raw)
}
