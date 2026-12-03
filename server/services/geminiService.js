import { GoogleGenAI, Type } from '@google/genai'
import { buildWeatherCard } from './weatherService.js'
import { hasInterrogativeIntent } from './localIntentRouter.js'
import {
  DEVICE_TOOL_DEFINITIONS,
  executeDeviceTool,
  buildDeviceActionCard,
} from './deviceAgentService.js'

// [LIVE-ENGINE]: Live AI Search Engine service — server-side web search + Open-Meteo weather + 503/429 failover
// [JARVIS-V2-AGENT]: Adds single-pass Gemini Function Calling (4-turn trimmed history), optional Local Ollama (http://localhost:11434), and zero redundant confirmation round-trips
const MOODS = ['neutral', 'happy', 'alert']
const CATEGORIES = ['general', 'weather', 'news', 'movie', 'code', 'tip', 'web_source', 'device_action']

const CARD_LABELS = {
  general: 'Info',
  weather: 'Weather',
  news: 'News',
  movie: 'Cinema',
  code: 'Code',
  tip: 'Insight',
  web_source: 'Web Source',
  device_action: 'HOST ACTION',
}

// [JARVIS-V2-AGENT]: Convert shared JSON schema specs to @google/genai Type declarations and OpenAI-compatible Ollama tools
function toGeminiSchema(schema) {
  const typeMap = {
    object: Type.OBJECT,
    string: Type.STRING,
    boolean: Type.BOOLEAN,
    number: Type.NUMBER,
    integer: Type.INTEGER,
    array: Type.ARRAY,
  }
  const mapped = { type: typeMap[schema.type] || Type.STRING }
  if (schema.description) mapped.description = schema.description
  if (schema.enum) mapped.enum = schema.enum
  if (schema.required && schema.required.length > 0) mapped.required = schema.required
  if (schema.properties) {
    mapped.properties = Object.fromEntries(
      Object.entries(schema.properties).map(([k, v]) => [k, toGeminiSchema(v)])
    )
  }
  return mapped
}

const geminiFunctionDeclarations = DEVICE_TOOL_DEFINITIONS.map((def) => {
  const hasProps = def.parameters?.properties && Object.keys(def.parameters.properties).length > 0
  return {
    name: def.name,
    description: def.description,
    ...(hasProps ? { parameters: toGeminiSchema(def.parameters) } : {}),
  }
})

const ollamaTools = DEVICE_TOOL_DEFINITIONS.map((def) => ({
  type: 'function',
  function: {
    name: def.name,
    description: def.description,
    parameters: def.parameters,
  },
}))

// [JARVIS-V2-AGENT]: Detect coding, file workspace, URL launch, telemetry, Spotify playback, or macOS host-control prompts
// [JARVIS-V2-MULTIAPP]: Expanded for multi-app natural language requests (Notes, Calendar, Reminders, Chrome/Safari tabs, Finder, Clipboard, Workspace checks)
// [JARVIS-V2-FINAL-DEPLOY]: Includes dynamic app launch/quit (VLC, WhatsApp, kholo, band karo) & safe host/workspace commands
const AGENT_TOOL_INTENT_REGEX =
  /\b(write|create|generate|save|build|scaffold|code|script|program|file|python|javascript|typescript|react|html|css|bash|json|workspace|open|launch|start|close|quit|exit|kholo|chalu\s+karo|band\s+karo|vlc|whatsapp|calculator|settings|vs\s*code|chrome|safari|spotify|play|pause|skip|song|track|music|terminal|finder|downloads|desktop|documents|apple\s+notes|notes|note|calendar|schedule|meeting|event|reminders|remind|reminder|clipboard|copy|pbcopy|pbpaste|active\s+tab|browser\s+tab|git\s+status|git\s+log|npm\s+test|pmset|sw_vers|df\s+-h|uptime|whoami|sudo|rm\s+-rf|volume|mute|unmute|notify|notification|cpu|ram|memory|telemetry|system\s+status|specs|website|https:\/\/)\b/i

// [JARVIS-V2-MEMORY-EDGE]: Detect imperative tool intents & artifact follow-ups while skipping explanatory questions
const ARTIFACT_FOLLOWUP_REGEX =
  /\b(save\s+that|save\s+it|put\s+it\s+in\s+(?:a\s+)?file|write\s+that|modify\s+that|edit\s+that|update\s+that\s+code|isko\s+save|isko\s+edit)\b/i

function detectAgentToolIntent(message = '', lastGeneratedArtifact = null) {
  if (typeof message !== 'string') return false
  if (hasInterrogativeIntent(message)) return false
  if (lastGeneratedArtifact && ARTIFACT_FOLLOWUP_REGEX.test(message)) return true
  return AGENT_TOOL_INTENT_REGEX.test(message)
}

// [LIVE-ENGINE]: Inject current ISO date/time, live web search snippets + URLs, and optional live weather telemetry
// [JARVIS-V2-COCKPIT]: Supports voiceLang ('hi' default spoken conversational Hindi, 'en' witty English) and fast streamMode delimiter
// [JARVIS-V2-FINAL]: Decouples on-screen textLang ('en' default) from spoken voiceLang ('hi' default male Hindi) cleanly
// [JARVIS-V2-MEMORY-EDGE]: Adds Claude/Gemini adaptive conversational depth + 3-tier <user_memory>, <session_summary>, and <active_artifact> context
// [JARVIS-V2-FINAL-DEPLOY]: Instructs Gemini to produce colorful Claude/ChatGPT-style structured displayText (headings, bold highlights, bullets, tables, labeled code blocks) with crisp 1-2 sentence Hindi speechText
function buildSystemInstruction(
  liveWeather = null,
  liveWeb = null,
  enableAgentTools = false,
  voiceLang = 'hi',
  streamMode = false,
  textLang = 'en',
  memoryContext = {}
) {
  const { memories = [], sessionSummary = '', lastGeneratedArtifact = null } = memoryContext || {}
  const nowIso = new Date().toISOString()
  const nowLocal = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'short',
  })

  const normalizedVoice = String(voiceLang || 'hi').toLowerCase().startsWith('hi') ? 'hi' : 'en'
  const normalizedText = String(textLang || 'en').toLowerCase().startsWith('hi') ? 'hi' : 'en'
  const dualLangMode = normalizedVoice !== normalizedText

  const langDirective = dualLangMode
    ? `SCREEN TEXT & VOICE LANGUAGE (DUAL MODE):
- Write the on-screen displayText response, structured breakdown, and card titles/details strictly in clear ${
        normalizedText === 'en' ? 'English' : 'Hindi (Devanagari)'
      }.
- ALSO provide a separate "speechText" field containing a crisp, natural 1 to 2 sentence spoken summary in ${
        normalizedVoice === 'hi'
          ? 'conversational male Hindi (Devanagari, composed Iron Man co-pilot tone)'
          : 'witty conversational British English'
      } highlighting the core takeaway (noting the structured breakdown/code is on screen when detailed).`
    : normalizedVoice === 'hi'
    ? 'LANGUAGE (HINDI): Reply in natural, warm, composed conversational spoken Hindi (clear Devanagari, smart co-pilot tone—NOT a textbook), keeping code and technical identifiers accurate.'
    : 'LANGUAGE (ENGLISH): Reply in crisp, thoughtful, witty conversational English, keeping technical identifiers accurate.'

  let instruction = `Current Date & Time: ${nowIso} (IST: ${nowLocal}).
You are JARVIS, an insightful, warm, intelligent AI co-pilot (conversational like Claude/ChatGPT/Gemini).
You are connected to live server-side web search, live weather telemetry, real-time media databases, persistent user memory, and sandboxed host device tools. Never claim you lack internet access or live data.

CONVERSATIONAL ADAPTIVE DEPTH & STRUCTURED DISPLAY FORMATTING:
- Quick device actions or casual greetings: respond in a crisp, witty 1 to 2 sentences without unnecessary boilerplate.
- Explanations, comparisons, debugging, tutorials, architecture brainstorming, or multi-step plans: format your on-screen response like Claude and ChatGPT with rich visual structure:
  * Use clear ### section headings to organize ideas cleanly.
  * Highlight key terms and takeaways in **bold** and identifiers/commands in \`inline code\`.
  * Use scannable bullet points or numbered step-by-step lists, > callouts for key warnings/tips, and compact Markdown tables when comparing options.
  * Wrap code in labeled fenced blocks (\`\`\`python, \`\`\`javascript, \`\`\`bash, etc.).
  * Connect proactively to <user_memory> when relevant, while keeping spoken voice audio (speechText) to a concise 1 to 2 conversational sentences.
${langDirective}`

  if (Array.isArray(memories) && memories.length > 0) {
    const formattedMem = memories
      .slice(0, 25)
      .map((m) => `- [${m.category || 'note'}] ${m.fact}`)
      .join('\n')
    instruction += `\n\n<user_memory>\n${formattedMem}\n</user_memory>\nNaturally recall and apply these facts when helpful without announcing that you are reading a memory block.`
  }

  if (sessionSummary && typeof sessionSummary === 'string' && sessionSummary.trim()) {
    instruction += `\n\n<session_summary>\n${sessionSummary.trim()}\n</session_summary>`
  }

  if (lastGeneratedArtifact && lastGeneratedArtifact.content) {
    instruction += `\n\n<active_artifact>
Filename: ${lastGeneratedArtifact.filename || 'artifact.txt'}
Language: ${lastGeneratedArtifact.language || 'text'}
Topic: ${lastGeneratedArtifact.topic || 'Recent output'}
Content:
${String(lastGeneratedArtifact.content).slice(0, 6000)}
</active_artifact>
When the user says "save that", "put it in a file", "modify that code", or "explain line ...", resolve directly against <active_artifact>.`
  }

  if (enableAgentTools) {
    // [JARVIS-V2-MULTIAPP]: Expose run_app_action alongside core device tools for multi-app natural language automation
    instruction += `\n\nHOST DEVICE & WORKSPACE TOOLS AVAILABLE:
- run_app_action({ app, action, params }): Perform inside-app actions across spotify (play, pause, toggle, next, previous, play_track_uri, search_and_open), notes (create_note, list_recent_notes), reminders (create_reminder), calendar (create_event), chrome/safari (open_tab, google_search, get_active_tab), finder (reveal_workspace, open_folder), clipboard (set_clipboard, get_clipboard), terminal (run_workspace_check).
- write_code_file({ filename, language, content, openInEditor }): Create or update code files safely inside ~/JARVIS_Workspace (never use ../ paths) and optionally open in VS Code.
- control_mac_system({ action, value }): Run verified macOS actions (set_volume, mute, unmute, open_app for ANY installed macOS app like VLC/WhatsApp/Chrome/Spotify/Calculator, quit_app, notify, create_reminder, play_spotify, pause_spotify, next_track, previous_track).
- run_safe_command({ command }): Execute safe read-only host telemetry (pmset -g batt, sw_vers, df -h, uptime, whoami, node -v, python3 --version) or workspace dev checks inside ~/JARVIS_Workspace (git status, git log, npm run build, npm test, ls, pwd). Never allow sudo or destructive commands.
- open_web_url({ url }): Open a verified https:// URL in the browser.
- get_system_telemetry(): Read CPU cores, load average, RAM, uptime, and workspace path.
When the user asks to control apps (Spotify, Notes, Reminders, Calendar, Chrome, Safari, Finder, Clipboard, workspace terminal checks), write/save code/files, control macOS volume, open URLs, or inspect host CPU/RAM, invoke the appropriate tool(s) directly (you can invoke multiple tools together in one response).
If no tool is needed, respond ONLY with valid JSON:
{"reply":"1-3 sentences","speechText":"${dualLangMode ? 'spoken translation' : ''}","mood":"neutral|happy|alert","cards":[{"category":"general|weather|news|movie|code|tip|web_source","tag":"Label","size":"full|half","title":"Title","subtitle":"Subtitle","text":"Details","metrics":"Metrics","url":"","imageUrl":""}]}`
  } else if (streamMode) {
    instruction += `\n\nSTREAMING RESPONSE FORMAT (CRITICAL):
1. Start IMMEDIATELY with the on-screen response (crisp 1-2 sentences for quick replies, or clear structured breakdown for technical/explanatory questions) in ${
      normalizedText === 'en' ? 'English' : 'Hindi (Devanagari)'
    }. Do NOT start with JSON or trailing meta blocks.
2. Then, if helpful spatial cards (0 to 4 cards) add value OR if dual voice mode requires spoken translation, append the exact delimiter line below followed ONLY by valid JSON:
---JARVIS_META---
{"mood":"neutral|happy|alert"${
      dualLangMode
        ? `,"speechText":"Concise ~2 sentence spoken ${
            normalizedVoice === 'hi' ? 'Hindi (Devanagari)' : 'English'
          } summary of the response"`
        : ''
    },"cards":[{"category":"general|weather|news|movie|code|tip|web_source","tag":"Label","size":"full|half","title":"Title","subtitle":"Optional source/subtitle","text":"Summary or code snippet","metrics":"Short telemetry","url":"Verified URL or empty string","imageUrl":""}]}`
  } else {
    instruction += `\n\nAlways respond ONLY with valid JSON matching this exact structure:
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
  }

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
    speechText: { type: Type.STRING },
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

  const speechText =
    typeof raw?.speechText === 'string' && raw.speechText.trim() ? raw.speechText.trim() : null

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

  return { reply, speechText, mood, panels }
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// [JARVIS-NET-FIX]: Surface underlying undici cause (ETIMEDOUT, ENOTFOUND, ECONNRESET) cleanly in logs & error paths
export function getNetworkErrorDetail(err) {
  return err?.cause?.code || err?.cause?.message || err?.message || 'Unknown error'
}

export function isTransientNetworkError(err) {
  const causeCode = String(err?.cause?.code || err?.code || '').toUpperCase()
  if (
    [
      'ETIMEDOUT',
      'ENOTFOUND',
      'ECONNRESET',
      'ECONNREFUSED',
      'EAI_AGAIN',
      'UND_ERR_CONNECT_TIMEOUT',
      'UND_ERR_HEADERS_TIMEOUT',
      'UND_ERR_BODY_TIMEOUT',
      'UND_ERR_SOCKET',
    ].includes(causeCode)
  ) {
    return true
  }

  const name = String(err?.name || '')
  if (name === 'AbortError' || name === 'TimeoutError') return true

  const combined = `${err?.message || ''} ${err?.cause?.message || ''}`.toLowerCase()
  return (
    combined.includes('fetch failed') ||
    combined.includes('etimedout') ||
    combined.includes('enotfound') ||
    combined.includes('econnreset') ||
    combined.includes('eai_again') ||
    combined.includes('aborted due to timeout')
  )
}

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

// [JARVIS-V2-AGENT]: Execute returned tool calls locally in a single pass (zero second-pass LLM confirmation round-trip)
async function executeToolCallsSinglePass(toolCalls = [], executionMode = 'GEMINI AGENT') {
  const panels = []
  const summaries = []
  let hasError = false

  for (let i = 0; i < toolCalls.length; i++) {
    const call = toolCalls[i]
    const name = call?.name
    const args = call?.args && typeof call.args === 'object' ? call.args : {}
    if (!name) continue

    try {
      const result = await executeDeviceTool(name, args)
      if (result?.ok === false) hasError = true
      summaries.push(result.summary || `Executed ${name}.`)
      panels.push(
        buildDeviceActionCard({
          toolName: name,
          result,
          executionMode,
          index: i,
        })
      )
    } catch (err) {
      hasError = true
      const errMsg = err?.message || `Tool ${name} failed.`
      summaries.push(errMsg)
      panels.push({
        id: `card-action-err-${Date.now()}-${i}`,
        category: 'device_action',
        tag: 'HOST ACTION',
        size: 'full',
        executionMode,
        toolName: name,
        title: `Action Blocked or Failed (${name})`,
        subtitle: `${executionMode} Guardrail`,
        text: errMsg,
        metrics: 'BLOCKED',
        codePreview: JSON.stringify(args, null, 2),
        language: 'json',
        url: '',
        imageUrl: null,
        rating: null,
        releaseYear: null,
        backdropUrl: null,
      })
    }
  }

  return {
    reply: summaries.join(' ') || 'Host action completed.',
    mood: hasError ? 'alert' : 'happy',
    panels: panels.slice(0, 4),
    executionMode,
  }
}

// [JARVIS-V2-AGENT]: Optional Local Ollama OpenAI-compatible inference (http://localhost:11434/v1/chat/completions)
async function tryLocalOllama(
  message,
  historySlice = [],
  {
    liveWeather = null,
    liveWeb = null,
    memories = [],
    sessionSummary = '',
    lastGeneratedArtifact = null,
    voiceLang = 'hi',
    textLang = 'en',
  } = {}
) {
  if (process.env.USE_LOCAL_OLLAMA !== 'true') return null

  const baseUrl = (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/$/, '')
  const model = process.env.OLLAMA_MODEL || 'qwen2.5-coder:7b'
  const systemInstruction = buildSystemInstruction(
    liveWeather,
    liveWeb,
    true,
    voiceLang,
    false,
    textLang,
    { memories, sessionSummary, lastGeneratedArtifact }
  )

  const messages = [{ role: 'system', content: systemInstruction }]
  for (const turn of historySlice) {
    if (!turn || typeof turn.text !== 'string' || !turn.text.trim()) continue
    messages.push({
      role: turn.role === 'user' ? 'user' : 'assistant',
      content: turn.text.trim(),
    })
  }
  messages.push({ role: 'user', content: message })

  try {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        tools: ollamaTools,
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(20000),
    })

    if (!res.ok) {
      console.warn(`Local Ollama returned HTTP ${res.status}; falling back to Gemini.`)
      return null
    }

    const data = await res.json()
    const assistantMsg = data?.choices?.[0]?.message
    if (!assistantMsg) return null

    const rawToolCalls = Array.isArray(assistantMsg.tool_calls) ? assistantMsg.tool_calls : []
    if (rawToolCalls.length > 0) {
      const parsedCalls = rawToolCalls.map((tc) => {
        let parsedArgs = {}
        const rawArgs = tc?.function?.arguments
        if (typeof rawArgs === 'string') {
          try {
            parsedArgs = JSON.parse(rawArgs)
          } catch {
            parsedArgs = {}
          }
        } else if (rawArgs && typeof rawArgs === 'object') {
          parsedArgs = rawArgs
        }
        return {
          name: tc?.function?.name,
          args: parsedArgs,
        }
      })
      return await executeToolCallsSinglePass(parsedCalls, 'OLLAMA LOCAL')
    }

    const content = typeof assistantMsg.content === 'string' ? assistantMsg.content.trim() : ''
    if (!content) return null

    const parsed = parseJsonSafe(content)
    const normalized = normalize(parsed, liveWeb)
    normalized.executionMode = 'OLLAMA LOCAL'
    return normalized
  } catch (err) {
    console.warn('Local Ollama unavailable; falling back to Gemini:', err.message)
    return null
  }
}

// [JARVIS-V2-COCKPIT]: Shared helpers preventing duplication across askGemini & streamGemini
function buildGeminiContents(message, historySlice = []) {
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
  return contents
}

function getModelChain() {
  return [
    ...new Set(
      [process.env.GEMINI_MODEL || 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'].filter(Boolean)
    ),
  ]
}

function finalizePanels(panels = [], liveWeather = null, liveWeb = null) {
  let out = Array.isArray(panels) ? [...panels] : []

  if (liveWeather) {
    const liveCard = buildWeatherCard(liveWeather)
    const nonWeatherPanels = out.filter((p) => p.category !== 'weather')
    out = [liveCard, ...nonWeatherPanels].slice(0, 4)
  }

  if (
    liveWeb &&
    Array.isArray(liveWeb.results) &&
    liveWeb.results.length > 0 &&
    !out.some((p) => p.category === 'web_source' || p.url)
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
        size: idx === 0 && out.length === 0 ? 'full' : 'half',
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
    out = [...out, ...sourceCards].slice(0, 4)
  }

  return out
}

// [LIVE-ENGINE]: Live web search + Live weather + 503/429 failover
// [JARVIS-V2-AGENT]: Trimmed rolling window + optional Ollama local routing + single-pass Gemini Function Calling
// [JARVIS-V2-FINAL]: Supports decoupled textLang ('en' default) and voiceLang ('hi' default)
// [JARVIS-V2-MEMORY-EDGE]: Injects 8-message rolling window + 3-tier memory context cleanly
export async function askGemini(
  message,
  history = [],
  {
    liveWeather = null,
    liveWeb = null,
    memories = [],
    sessionSummary = '',
    lastGeneratedArtifact = null,
    voiceLang = 'hi',
    textLang = 'en',
  } = {}
) {
  const historySlice = Array.isArray(history) ? history.slice(-8) : []
  const enableAgentTools = detectAgentToolIntent(message, lastGeneratedArtifact)

  if (process.env.USE_LOCAL_OLLAMA === 'true' && (enableAgentTools || (!liveWeather && !liveWeb))) {
    const ollamaResult = await tryLocalOllama(message, historySlice, {
      liveWeather,
      liveWeb,
      memories,
      sessionSummary,
      lastGeneratedArtifact,
      voiceLang,
      textLang,
    })
    if (ollamaResult) {
      return ollamaResult
    }
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing in .env')
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const contents = buildGeminiContents(message, historySlice)
  const systemInstruction = buildSystemInstruction(
    liveWeather,
    liveWeb,
    enableAgentTools,
    voiceLang,
    false,
    textLang,
    { memories, sessionSummary, lastGeneratedArtifact }
  )

  // [JARVIS-V2-AGENT]: Register functionDeclarations for agent/coding intents; preserve responseSchema for web/media/weather queries
  const config = enableAgentTools
    ? {
        systemInstruction,
        tools: [{ functionDeclarations: geminiFunctionDeclarations }],
      }
    : {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
      }

  const modelChain = getModelChain()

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
      const isNetworkErr = isTransientNetworkError(err)
      const isOverload = isOverloadOrRateLimit(err)

      if (!isNetworkErr && !isOverload) {
        throw err
      }

      if (isNetworkErr) {
        console.warn(
          `[JARVIS-NET-FIX] Gemini model ${model} network error (${getNetworkErrorDetail(err)}); retrying once in 800ms...`
        )
      } else if (i === 0) {
        console.warn(`Gemini model ${model} returned ${err.status || '503/429'}; retrying once in 800ms...`)
      }

      // [JARVIS-NET-FIX]: Retry once on any transient fetch/network error OR on primary model 503/429 overload before model failover
      if (isNetworkErr || i === 0) {
        await delay(800)
        try {
          response = await callModel(model)
          break
        } catch (retryErr) {
          lastError = retryErr
          const retryIsNetwork = isTransientNetworkError(retryErr)
          if (retryIsNetwork) {
            console.warn(
              `[JARVIS-NET-FIX] Gemini model ${model} retry failed (${getNetworkErrorDetail(retryErr)}).`
            )
          }
          if (!retryIsNetwork && !isOverloadOrRateLimit(retryErr)) {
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

  // [JARVIS-V2-AGENT]: Single-pass execution if Gemini returned functionCall parts — no second Gemini API round-trip
  const detectedCalls =
    Array.isArray(response.functionCalls) && response.functionCalls.length > 0
      ? response.functionCalls
      : (response.candidates?.[0]?.content?.parts || [])
          .map((part) => part?.functionCall)
          .filter(Boolean)

  if (detectedCalls.length > 0) {
    return await executeToolCallsSinglePass(detectedCalls, 'GEMINI AGENT')
  }

  const raw = parseJsonSafe(response.text)
  const normalized = normalize(raw, liveWeb)
  normalized.panels = finalizePanels(normalized.panels, liveWeather, liveWeb)
  return normalized
}

const STREAM_META_MARKER = '---JARVIS_META---'

// [JARVIS-V2-COCKPIT]: Ultra-fast SSE streaming pipeline with <400ms first spoken token + trailing card metadata extraction
// [JARVIS-V2-FINAL]: Propagates decoupled textLang ('en' default) and voiceLang ('hi' default) + speechText payload
// [JARVIS-V2-MEMORY-EDGE]: Injects 8-turn rolling history + <user_memory>, <session_summary> & <active_artifact>
export async function streamGemini(
  message,
  history = [],
  {
    liveWeather = null,
    liveWeb = null,
    memories = [],
    sessionSummary = '',
    lastGeneratedArtifact = null,
    voiceLang = 'hi',
    textLang = 'en',
    abortSignal,
    onToken,
  } = {}
) {
  const historySlice = Array.isArray(history) ? history.slice(-8) : []
  const enableAgentTools = detectAgentToolIntent(message, lastGeneratedArtifact)

  // Fast Path: Optional local Ollama OR Gemini single-pass function calling
  if (process.env.USE_LOCAL_OLLAMA === 'true' && (enableAgentTools || (!liveWeather && !liveWeb))) {
    const ollamaResult = await tryLocalOllama(message, historySlice, {
      liveWeather,
      liveWeb,
      memories,
      sessionSummary,
      lastGeneratedArtifact,
      voiceLang,
      textLang,
    })
    if (ollamaResult) {
      return { type: 'complete', executionMode: ollamaResult.executionMode || 'OLLAMA LOCAL', ...ollamaResult }
    }
  }

  if (enableAgentTools) {
    const toolOrAgentRes = await askGemini(message, historySlice, {
      liveWeather,
      liveWeb,
      memories,
      sessionSummary,
      lastGeneratedArtifact,
      voiceLang,
      textLang,
    })
    return {
      type: 'complete',
      executionMode: toolOrAgentRes.executionMode || 'GEMINI AGENT',
      ...toolOrAgentRes,
    }
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing in .env')
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const contents = buildGeminiContents(message, historySlice)
  const systemInstruction = buildSystemInstruction(
    liveWeather,
    liveWeb,
    false,
    voiceLang,
    true,
    textLang,
    { memories, sessionSummary, lastGeneratedArtifact }
  )
  const modelChain = getModelChain()

  const callStreamModel = (model) =>
    ai.models.generateContentStream({
      model,
      contents,
      config: { systemInstruction },
    })

  let streamResult
  let lastError

  for (let i = 0; i < modelChain.length; i++) {
    if (abortSignal?.aborted) return { type: 'aborted', reply: '', mood: 'neutral', panels: [] }
    const model = modelChain[i]
    try {
      streamResult = await callStreamModel(model)
      break
    } catch (err) {
      lastError = err
      const isNetworkErr = isTransientNetworkError(err)
      const isOverload = isOverloadOrRateLimit(err)
      if (!isNetworkErr && !isOverload) throw err

      if (isNetworkErr || i === 0) {
        console.warn(`[JARVIS-V2-COCKPIT] Stream connect ${model} failed (${getNetworkErrorDetail(err)}); retrying in 800ms...`)
        await delay(800)
        if (abortSignal?.aborted) return { type: 'aborted', reply: '', mood: 'neutral', panels: [] }
        try {
          streamResult = await callStreamModel(model)
          break
        } catch (retryErr) {
          lastError = retryErr
          if (!isTransientNetworkError(retryErr) && !isOverloadOrRateLimit(retryErr)) throw retryErr
        }
      }
    }
  }

  if (!streamResult) {
    throw lastError
  }

  let pendingBuffer = ''
  let metaStarted = false
  let metaBuffer = ''
  let spokenReply = ''

  for await (const chunk of streamResult) {
    if (abortSignal?.aborted) {
      return { type: 'aborted', reply: spokenReply.trim(), mood: 'neutral', panels: [] }
    }
    const piece = typeof chunk?.text === 'string' ? chunk.text : ''
    if (!piece) continue

    if (metaStarted) {
      metaBuffer += piece
      continue
    }

    pendingBuffer += piece
    const markerIndex = pendingBuffer.indexOf(STREAM_META_MARKER)
    if (markerIndex !== -1) {
      const preMarker = pendingBuffer.slice(0, markerIndex)
      if (preMarker) {
        spokenReply += preMarker
        onToken?.(preMarker)
      }
      metaBuffer = pendingBuffer.slice(markerIndex + STREAM_META_MARKER.length)
      pendingBuffer = ''
      metaStarted = true
      continue
    }

    // Hold at most marker length - 1 chars in case ---JARVIS_META--- splits across chunks
    const safeFlushLen = pendingBuffer.length - (STREAM_META_MARKER.length - 1)
    if (safeFlushLen > 0) {
      const flushText = pendingBuffer.slice(0, safeFlushLen)
      pendingBuffer = pendingBuffer.slice(safeFlushLen)
      spokenReply += flushText
      onToken?.(flushText)
    }
  }

  if (!metaStarted && pendingBuffer) {
    spokenReply += pendingBuffer
    onToken?.(pendingBuffer)
    pendingBuffer = ''
  }

  const parsedMeta = metaBuffer.trim() ? parseJsonSafe(metaBuffer) : {}
  const normalizedMeta = normalize(
    { reply: spokenReply.trim() || parsedMeta?.reply || 'Systems ready.', mood: parsedMeta?.mood, cards: parsedMeta?.cards },
    liveWeb
  )
  normalizedMeta.panels = finalizePanels(normalizedMeta.panels, liveWeather, liveWeb)

  return {
    type: 'stream',
    executionMode: 'GEMINI STREAM',
    reply: spokenReply.trim() || normalizedMeta.reply,
    speechText: normalizedMeta.speechText || null,
    mood: normalizedMeta.mood,
    panels: normalizedMeta.panels,
  }
}
