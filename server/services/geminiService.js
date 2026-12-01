import { GoogleGenAI, Type } from '@google/genai'
import { buildWeatherCard } from './weatherService.js'

// [LIVE-ENGINE]: Live AI Search Engine service — server-side web search + Open-Meteo weather + 10-turn memory + 503/429 failover (zero googleSearch quota dependency)
const MOODS = ['neutral', 'happy', 'alert']
const CATEGORIES = ['general', 'weather', 'news', 'movie', 'code', 'tip', 'web_source']

const CARD_LABELS = {
  general: 'Info',
  weather: 'Weather',
  news: 'News',
  movie: 'Cinema',
  code: 'Code',
  tip: 'Insight',
  web_source: 'Web Source',
}

// [LIVE-ENGINE]: Inject current ISO date/time, live web search snippets + URLs, and optional live weather telemetry
function buildSystemInstruction(liveWeather = null, liveWeb = null) {
  const nowIso = new Date().toISOString()
  const nowLocal = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'short',
  })

  let instruction = `Current Date & Time: ${nowIso} (IST: ${nowLocal}).
You are JARVIS, an intelligent, calm personal AI assistant.
You are connected to live server-side web search, live weather telemetry, and real-time media databases. Never claim you lack internet access or live data. Always provide direct, up-to-date answers.

Always respond ONLY with valid JSON matching this exact structure:
{
  "reply": "1 to 3 crisp, measured spoken sentences.",
  "mood": "neutral" | "happy" | "alert",
  "cards": [
    {
      "category": "general" | "weather" | "news" | "movie" | "code" | "tip" | "web_source",
      "tag": "Short badge label",
      "size": "full" | "half",
      "title": "Concise headline, source title, or movie/topic title",
      "subtitle": "Optional domain/source name or secondary context",
      "text": "Structured summary, code snippet, or details",
      "metrics": "Short key telemetry (e.g. '★ 8.7 • 2024', 'v2.4.0', 'Source')",
      "url": "Exact verified URL from the live web results if applicable, otherwise empty string",
      "imageUrl": ""
    }
  ]
}
Guidelines:
- Return 0 to 4 cards when helpful detail, recommendations, web sources, news, weather, or code add value; return 0 cards for simple greetings/chit-chat.
- Use "happy" for positive/upbeat news, "alert" for urgent warnings/errors, and "neutral" otherwise.`

  if (liveWeather) {
    instruction += `\n\nLIVE WEATHER TELEMETRY (Open-Meteo verified right now — use these exact numbers in your reply and weather card):
- Location: ${liveWeather.city}${liveWeather.country ? `, ${liveWeather.country}` : ''}
- Condition: ${liveWeather.condition}
- Temperature: ${liveWeather.temperature}°C (Feels like ${liveWeather.feelsLike}°C)
- Humidity: ${liveWeather.humidity}%
- Wind Speed: ${liveWeather.windSpeed} km/h`
  }

  if (liveWeb && Array.isArray(liveWeb.results) && liveWeb.results.length > 0) {
    const formattedResults = liveWeb.results
      .map(
        (r, idx) =>
          `[${idx + 1}] Title: ${r.title}\n    URL: ${r.url}\n    Snippet: ${r.snippet || 'No snippet'}`
      )
      .join('\n')

    instruction += `\n\nLIVE WEB SEARCH RESULTS (${liveWeb.provider || 'live-web'} — fetched right now at ${nowIso}):
${liveWeb.answer ? `Direct Answer Summary: ${liveWeb.answer}\n` : ''}${formattedResults}

INSTRUCTIONS FOR USING LIVE WEB RESULTS:
- Synthesize a clear, direct, up-to-date answer in "reply" grounded in these live web results.
- Include clickable source cards with "category": "web_source" (and exact verified "url" values from the list above) so the user can inspect and click the sources.`
  }

  return instruction
}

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

function parseJsonSafe(rawText = '') {
  if (!rawText || typeof rawText !== 'string') return {}
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1))
      } catch {
        return { reply: rawText.trim() }
      }
    }
    return { reply: rawText.trim() }
  }
}

function normalize(raw, liveWeb = null) {
  const reply =
    typeof raw?.reply === 'string' && raw.reply.trim()
      ? raw.reply.trim()
      : 'All diagnostic channels operational.'

  const mood = MOODS.includes(raw?.mood) ? raw.mood : 'neutral'
  const cards = Array.isArray(raw?.cards) ? raw.cards : []
  const webResults = Array.isArray(liveWeb?.results) ? liveWeb.results : []
  const webImages = Array.isArray(liveWeb?.images) ? liveWeb.images : []

  const panels = cards
    .filter((c) => c && typeof c.title === 'string' && typeof c.text === 'string')
    .slice(0, 4)
    .map((c, i) => {
      const category = CATEGORIES.includes(c.category) ? c.category : 'general'
      const tag = c.tag?.trim() || CARD_LABELS[category] || 'Info'
      const size = c.size === 'full' || c.size === 'half' ? c.size : (i === 0 ? 'full' : 'half')
      const rawUrl = typeof c.url === 'string' && c.url.startsWith('http') ? c.url.trim() : ''
      const fallbackWebUrl =
        !rawUrl && (category === 'web_source' || category === 'news') && webResults[i]?.url
          ? webResults[i].url
          : ''
      const rawImg =
        typeof c.imageUrl === 'string' && c.imageUrl.startsWith('http') ? c.imageUrl.trim() : null
      const fallbackWebImg = !rawImg && webImages[i] ? webImages[i] : null

      return {
        id: `card-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        category,
        tag,
        size,
        title: c.title.trim(),
        subtitle: (typeof c.subtitle === 'string' ? c.subtitle.trim() : '') || '',
        text: c.text.trim(),
        metrics: (typeof c.metrics === 'string' ? c.metrics.trim() : '') || '',
        url: rawUrl || fallbackWebUrl || '',
        imageUrl: rawImg || fallbackWebImg || null,
        rating: typeof c.rating === 'number' ? c.rating : null,
        releaseYear: typeof c.releaseYear === 'string' ? c.releaseYear : null,
        backdropUrl: null,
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

// [LIVE-ENGINE]: Multi-turn (10 turns) + Server-Side Live Web Search + Live Weather + 503/429 retry & failover (no googleSearch tool)
export async function askGemini(message, history = [], { liveWeather = null, liveWeb = null } = {}) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing in .env')
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

  const historySlice = Array.isArray(history) ? history.slice(-10) : []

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

  const systemInstruction = buildSystemInstruction(liveWeather, liveWeb)

  // [LIVE-ENGINE]: Native googleSearch tool removed so Gemini free-tier calls never trigger 429 grounding quota errors
  const config = {
    systemInstruction,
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

  const raw = parseJsonSafe(response.text)
  const normalized = normalize(raw, liveWeb)

  // Ensure a live weather card is present when live weather telemetry was fetched
  if (liveWeather) {
    const liveCard = buildWeatherCard(liveWeather)
    const nonWeatherPanels = normalized.panels.filter((p) => p.category !== 'weather')
    normalized.panels = [liveCard, ...nonWeatherPanels].slice(0, 4)
  }

  // Ensure clickable web_source cards appear if liveWeb returned results and Gemini omitted source cards
  if (
    liveWeb &&
    Array.isArray(liveWeb.results) &&
    liveWeb.results.length > 0 &&
    !normalized.panels.some((p) => p.category === 'web_source' || p.url)
  ) {
    const sourceCards = liveWeb.results.slice(0, 2).map((r, idx) => {
      let host = 'Live Web'
      try {
        host = new URL(r.url).hostname.replace(/^www\./, '')
      } catch {
        host = 'Live Web'
      }
      return {
        id: `card-websource-${Date.now()}-${idx}`,
        category: 'web_source',
        tag: 'Web Source',
        size: idx === 0 && normalized.panels.length === 0 ? 'full' : 'half',
        title: r.title,
        subtitle: host,
        text: r.snippet || r.title,
        metrics: 'Live Source',
        url: r.url,
        imageUrl: liveWeb.images?.[idx] || null,
        rating: null,
        releaseYear: null,
        backdropUrl: null,
      }
    })
    normalized.panels = [...normalized.panels, ...sourceCards].slice(0, 4)
  }

  return normalized
}
