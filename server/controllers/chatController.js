import {
  askGemini,
  streamGemini,
  getNetworkErrorDetail,
  isTransientNetworkError,
} from '../services/geminiService.js'
import { detectWeatherRequest, getLiveWeather } from '../services/weatherService.js'
import { detectWebSearchRequest, searchLiveWeb } from '../services/webSearchService.js'
import { enrichCardsWithImages } from '../services/mediaEnricher.js'
import { matchDirectCommand } from '../services/localIntentRouter.js'

function classifyChatError(err) {
  const status = Number(err?.status ?? err?.code)
  const msgUpper = String(err?.message || '').toUpperCase()

  if (status === 429 || msgUpper.includes('RESOURCE_EXHAUSTED') || msgUpper.includes('429')) {
    return {
      status: 429,
      error: 'Gemini free-tier rate limit reached — please wait a few seconds and retry.',
    }
  }

  if (isTransientNetworkError(err)) {
    return {
      status: 504,
      error: 'Network timeout reaching Gemini API — check your internet/DNS connection and retry.',
    }
  }

  if (status === 503 || msgUpper.includes('503') || msgUpper.includes('UNAVAILABLE')) {
    return {
      status: 503,
      error: 'Gemini servers are temporarily overloaded — please wait a moment and retry.',
    }
  }

  return {
    status: 502,
    error: 'The AI service failed. Please try again.',
  }
}

async function fetchLiveContext(trimmedMessage) {
  const isWeatherQuery = detectWeatherRequest(trimmedMessage)
  const isWebQuery = detectWebSearchRequest(trimmedMessage)

  const [liveWeather, liveWeb] = await Promise.all([
    isWeatherQuery
      ? getLiveWeather(trimmedMessage).catch((err) => {
          console.warn('Live weather lookup skipped:', getNetworkErrorDetail(err))
          return null
        })
      : Promise.resolve(null),
    isWebQuery
      ? searchLiveWeb(trimmedMessage).catch((err) => {
          console.warn('Live web search skipped:', getNetworkErrorDetail(err))
          return null
        })
      : Promise.resolve(null),
  ])

  return { liveWeather, liveWeb }
}

// [LIVE-ENGINE]: Chat controller orchestrating live Open-Meteo weather, server-side web search, Gemini synthesis, and real card enrichment
// [JARVIS-V2-AGENT]: Intercepts deterministic host/macOS commands in matchDirectCommand() first for 0 Gemini API calls
// [JARVIS-V2-MEMORY-EDGE]: Forwards 3-tier memory context { memories, sessionSummary, lastGeneratedArtifact } cleanly into AI synthesis
export const sendMessage = async (req, res) => {
  const {
    message,
    history,
    memories = [],
    sessionSummary = '',
    lastGeneratedArtifact = null,
    voiceLang = 'hi',
    textLang = 'en',
  } = req.body

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message is required' })
  }

  const trimmedMessage = message.trim()

  try {
    const directCommandResult = await matchDirectCommand(trimmedMessage)
    if (directCommandResult) {
      return res.json(directCommandResult)
    }

    const { liveWeather, liveWeb } = await fetchLiveContext(trimmedMessage)

    const result = await askGemini(trimmedMessage, Array.isArray(history) ? history : [], {
      liveWeather,
      liveWeb,
      memories,
      sessionSummary,
      lastGeneratedArtifact,
      voiceLang,
      textLang,
    })

    result.panels = await enrichCardsWithImages(result.panels, { liveWeb })
    res.json(result)
  } catch (err) {
    console.error('Gemini error:', getNetworkErrorDetail(err), err.message)
    const classified = classifyChatError(err)
    res.status(classified.status).json({ error: classified.error })
  }
}

// [JARVIS-V2-COCKPIT]: Ultra-fast SSE Streaming Endpoint (POST /api/chat/stream)
// [JARVIS-V2-FINAL]: Decouples screen textLang ('en' default) and voiceLang ('hi' default male Hindi) cleanly
export const streamMessage = async (req, res) => {
  const {
    message,
    history,
    memories = [],
    sessionSummary = '',
    lastGeneratedArtifact = null,
    voiceLang = 'hi',
    textLang = 'en',
    sessionId = null,
  } = req.body || {}

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message is required' })
  }

  const trimmedMessage = message.trim()
  const normalizedVoiceLang = String(voiceLang || 'hi').toLowerCase().startsWith('hi') ? 'hi' : 'en'
  const normalizedTextLang = String(textLang || 'en').toLowerCase().startsWith('hi') ? 'hi' : 'en'

  res.status(200)
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()

  const abortController = new AbortController()
  let closed = false

  req.on('close', () => {
    if (!res.writableEnded) {
      closed = true
      abortController.abort()
    }
  })

  const sendSse = (eventName, payload) => {
    if (closed || res.writableEnded || abortController.signal.aborted) return
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`)
  }

  try {
    // 1. Fast Path: Zero-API Local Intent Router (0 Gemini calls)
    const directCommandResult = await matchDirectCommand(trimmedMessage)
    if (directCommandResult) {
      const screenReply =
        normalizedTextLang === 'hi' && directCommandResult.speechText
          ? directCommandResult.speechText
          : directCommandResult.reply
      const spokenText =
        normalizedVoiceLang === 'hi'
          ? directCommandResult.speechText || screenReply
          : directCommandResult.reply

      sendSse('meta', {
        mode: 'ZERO-API LOCAL',
        voiceLang: normalizedVoiceLang,
        textLang: normalizedTextLang,
        sessionId,
        geminiCalls: 0,
      })
      sendSse('token', { text: screenReply })
      sendSse('cards', {
        panels: directCommandResult.panels || [],
        mood: directCommandResult.mood || 'happy',
      })
      sendSse('done', {
        ok: true,
        mode: 'ZERO-API LOCAL',
        mood: directCommandResult.mood || 'happy',
        fullReply: screenReply,
        speechText: spokenText,
      })
      if (!res.writableEnded) res.end()
      return
    }

    // 2. Gather live weather/web context when applicable
    const { liveWeather, liveWeb } = await fetchLiveContext(trimmedMessage)
    if (abortController.signal.aborted) return

    sendSse('meta', {
      mode: 'STREAM',
      voiceLang: normalizedVoiceLang,
      textLang: normalizedTextLang,
      sessionId,
    })

    const streamRes = await streamGemini(
      trimmedMessage,
      Array.isArray(history) ? history : [],
      {
        liveWeather,
        liveWeb,
        memories,
        sessionSummary,
        lastGeneratedArtifact,
        voiceLang: normalizedVoiceLang,
        textLang: normalizedTextLang,
        abortSignal: abortController.signal,
        onToken: (text) => sendSse('token', { text }),
      }
    )

    if (abortController.signal.aborted || streamRes?.type === 'aborted') {
      if (!res.writableEnded) res.end()
      return
    }

    // Single-pass tool / Ollama fast path emits cards + reply cleanly
    if (streamRes?.type === 'complete') {
      const enrichedPanels = await enrichCardsWithImages(streamRes.panels || [], { liveWeb })
      if (abortController.signal.aborted) return
      sendSse('cards', {
        panels: enrichedPanels,
        mood: streamRes.mood || 'happy',
        executionMode: streamRes.executionMode,
      })
      sendSse('token', { text: streamRes.reply })
      sendSse('done', {
        ok: true,
        mode: streamRes.executionMode || 'GEMINI AGENT',
        mood: streamRes.mood || 'happy',
        fullReply: streamRes.reply,
        speechText: streamRes.speechText || streamRes.reply,
      })
      if (!res.writableEnded) res.end()
      return
    }

    // Streaming chat path emits enriched spatial cards then done
    const enrichedPanels = await enrichCardsWithImages(streamRes.panels || [], { liveWeb })
    if (abortController.signal.aborted) return

    sendSse('cards', {
      panels: enrichedPanels,
      mood: streamRes.mood || 'neutral',
      executionMode: streamRes.executionMode || 'GEMINI STREAM',
    })
    sendSse('done', {
      ok: true,
      mode: streamRes.executionMode || 'GEMINI STREAM',
      mood: streamRes.mood || 'neutral',
      fullReply: streamRes.reply,
      speechText: streamRes.speechText || null,
    })
    if (!res.writableEnded) res.end()
  } catch (err) {
    if (abortController.signal.aborted || closed) {
      if (!res.writableEnded) res.end()
      return
    }
    console.error('Gemini stream error:', getNetworkErrorDetail(err), err.message)
    const classified = classifyChatError(err)
    sendSse('error', { status: classified.status, error: classified.error })
    if (!res.writableEnded) res.end()
  }
}
