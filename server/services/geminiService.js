import { GoogleGenAI, Type } from '@google/genai'

const MOODS = ['neutral', 'happy', 'alert']
const CATEGORIES = ['general', 'movie', 'code', 'tip']

const CARD_LABELS = { general: 'Info', movie: 'Movie', code: 'Code', tip: 'Tip' }
const CARD_IMAGES = { general: null, movie: '/panels/movie.jpg', code: '/panels/code.jpg', tip: null }

const SYSTEM_PROMPT = `You are Jarvis, a calm, helpful voice assistant.
Always answer as JSON that matches the schema.
- reply: one to three short sentences, because it is spoken aloud.
- mood: "neutral" for normal answers, "happy" for good news or thanks, "alert" for warnings, errors or urgent things.
- cards: 0 to 4 small cards that add useful detail beyond the reply, such as steps, options or recommendations. Use 0 cards for small talk and simple answers.
- Never invent live data such as the weather, the time, prices or news. If asked for live data, say you cannot check it yet and add no card for it.`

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
          title: { type: Type.STRING },
          text: { type: Type.STRING },
        },
        required: ['category', 'title', 'text'],
      },
    },
  },
  required: ['reply', 'mood', 'cards'],
}

// never trust what comes back: check the shape and fill in safe defaults
function normalize(raw) {
  const reply =
    typeof raw?.reply === 'string' && raw.reply.trim()
      ? raw.reply.trim()
      : 'Sorry, I could not think of an answer.'

  const mood = MOODS.includes(raw?.mood) ? raw.mood : 'neutral'

  const cards = Array.isArray(raw?.cards) ? raw.cards : []
  const panels = cards
    .filter((c) => c && typeof c.title === 'string' && typeof c.text === 'string')
    .slice(0, 4)
    .map((c) => {
      const category = CATEGORIES.includes(c.category) ? c.category : 'general'
      return {
        tag: CARD_LABELS[category],
        title: c.title.trim(),
        text: c.text.trim(),
        image: CARD_IMAGES[category],
      }
    })

  return { reply, mood, panels }
}

export async function askGemini(message) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing in .env')
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
    contents: message,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: 'application/json',
      responseSchema,
    },
  })

  let raw
  try {
    raw = JSON.parse(response.text)
  } catch {
    raw = { reply: response.text }
  }

  return normalize(raw)
}