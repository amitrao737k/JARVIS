import { askGemini } from '../services/geminiService.js'
import { detectWeatherRequest, getLiveWeather } from '../services/weatherService.js'
import { detectWebSearchRequest, searchLiveWeb } from '../services/webSearchService.js'
import { enrichCardsWithImages } from '../services/mediaEnricher.js'

// [LIVE-ENGINE]: Chat controller orchestrating live Open-Meteo weather, server-side web search (Tavily / DuckDuckGo + Wikipedia), Gemini synthesis, and real card image enrichment
export const sendMessage = async (req, res) => {
  const { message, history } = req.body

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message is required' })
  }

  const trimmedMessage = message.trim()

  try {
    const isWeatherQuery = detectWeatherRequest(trimmedMessage)
    const isWebQuery = detectWebSearchRequest(trimmedMessage)

    // Run live weather & live web search in parallel when applicable
    const [liveWeather, liveWeb] = await Promise.all([
      isWeatherQuery
        ? getLiveWeather(trimmedMessage).catch((err) => {
            console.warn('Live weather lookup skipped:', err.message)
            return null
          })
        : Promise.resolve(null),
      isWebQuery
        ? searchLiveWeb(trimmedMessage).catch((err) => {
            console.warn('Live web search skipped:', err.message)
            return null
          })
        : Promise.resolve(null),
    ])

    const result = await askGemini(
      trimmedMessage,
      Array.isArray(history) ? history : [],
      { liveWeather, liveWeb }
    )

    // [CARD-READER]: Enrich every card with verified media, Wikipedia/Gemini article, and related web search sources
    result.panels = await enrichCardsWithImages(result.panels, { liveWeb })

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
