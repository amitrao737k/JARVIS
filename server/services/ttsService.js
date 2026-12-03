// [JARVIS-V2-COCKPIT]: Zero-key Microsoft Neural TTS service using edge-tts-universal (hi-IN-MadhurNeural / en-GB-RyanNeural)
import { Communicate } from 'edge-tts-universal'

const VOICE_MAP = {
  hi: 'hi-IN-MadhurNeural',
  en: 'en-GB-RyanNeural',
}

// [JARVIS-V2-COCKPIT]: Strip markdown, URLs & fenced code blocks before speech synthesis
export function cleanTtsText(rawText = '', lang = 'hi') {
  if (typeof rawText !== 'string') return ''

  const codeReplacement =
    lang === 'hi' ? ' कोड आपकी स्क्रीन पर रख दिया है। ' : " I've placed the code on your screen. "

  return rawText
    .replace(/```[\s\S]*?```/g, codeReplacement)
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function resolveNeuralVoice(lang = 'hi') {
  return String(lang).toLowerCase().startsWith('hi') ? VOICE_MAP.hi : VOICE_MAP.en
}

// [JARVIS-V2-COCKPIT]: Stream audio/mpeg chunks directly to Express response with a true hard Promise.race 5s timeout
// [JARVIS-V2-FINAL]: Tuned default authoritative male delivery (rate: '+2%', pitch: '-4Hz') for hi-IN-MadhurNeural / en-GB-RyanNeural
export async function streamNeuralSpeech({
  text,
  lang = 'hi',
  rate = '+2%',
  pitch = '-4Hz',
  timeoutMs = 5000,
  res,
  abortSignal,
}) {
  const normalizedLang = String(lang).toLowerCase().startsWith('hi') ? 'hi' : 'en'
  const cleanedText = cleanTtsText(text, normalizedLang)

  if (!cleanedText) {
    const emptyErr = new Error('No speakable text provided.')
    emptyErr.status = 400
    throw emptyErr
  }

  const voice = resolveNeuralVoice(normalizedLang)
  const safeRate = typeof rate === 'string' && /^[+-]\d{1,3}%$/.test(rate.trim()) ? rate.trim() : '+2%'
  const safePitch =
    typeof pitch === 'string' && /^[+-]\d{1,3}Hz$/i.test(pitch.trim()) ? pitch.trim() : '-4Hz'

  const communicate = new Communicate(cleanedText, {
    voice,
    rate: safeRate,
    pitch: safePitch,
    connectionTimeout: Math.min(timeoutMs, 4000),
  })

  const iterator = communicate.stream()
  let headersSent = false
  let timeoutHandle
  let onAbort

  const guardPromise = new Promise((_, reject) => {
    timeoutHandle = setTimeout(() => {
      const timeoutErr = new Error('Neural TTS timed out after 5 seconds.')
      timeoutErr.status = 504
      reject(timeoutErr)
    }, timeoutMs)

    onAbort = () => {
      const abortErr = new Error('Client aborted TTS request.')
      abortErr.name = 'AbortError'
      abortErr.status = 499
      reject(abortErr)
    }

    if (abortSignal?.aborted) {
      onAbort()
    } else {
      abortSignal?.addEventListener?.('abort', onAbort, { once: true })
    }
  })

  try {
    while (true) {
      if (abortSignal?.aborted || res.writableEnded) break

      const step = await Promise.race([iterator.next(), guardPromise])
      if (step.done) break

      const chunk = step.value
      if (chunk?.type === 'audio' && chunk.data && chunk.data.length > 0) {
        if (!headersSent) {
          headersSent = true
          res.status(200)
          res.setHeader('Content-Type', 'audio/mpeg')
          res.setHeader('Cache-Control', 'no-store')
          res.setHeader('X-Jarvis-Voice', voice)
          res.flushHeaders?.()
        }
        res.write(chunk.data)
      }
    }

    if (!headersSent && !abortSignal?.aborted) {
      const noAudioErr = new Error('No audio bytes returned by Neural TTS.')
      noAudioErr.status = 502
      throw noAudioErr
    }

    if (!res.writableEnded) {
      res.end()
    }
  } finally {
    clearTimeout(timeoutHandle)
    if (onAbort) abortSignal?.removeEventListener?.('abort', onAbort)
    iterator.return?.().catch(() => {})
  }
}
