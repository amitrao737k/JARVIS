// [JARVIS-V2-AGENT]: Zero-API local intent router executing deterministic macOS/workspace commands with 0 Gemini API calls
// [JARVIS-V2-MULTIAPP]: Routes inside-app Spotify, Notes, Reminders, Calendar, Chrome/Safari, Finder, Clipboard & Workspace Terminal fast paths locally
import { executeDeviceTool, buildDeviceActionCard } from './deviceAgentService.js'

const URL_COMMAND_REGEX =
  /^(?:please\s+)?(?:open|launch|visit|go\s+to)\s+(https:\/\/[^\s]+)\s*[.!?]*$/i

// Spotify deterministic patterns
const SPOTIFY_RESUME_REGEX =
  /^(?:please\s+)?(?:(?:play|resume|start)\s+(?:(?:a|an|any|some|my|the|good)\s+)?(?:song|music|track|songs)\s+(?:on|in)\s+spotify|(?:play|resume)\s+spotify|(?:resume|unpause)\s+(?:the\s+)?(?:music|song))\s*[.!?]*$/i

const SPOTIFY_PLAY_QUERY_REGEX =
  /^(?:please\s+)?(?:play|put\s+on)\s+(?:the\s+)?(?:song\s+)?(.+?)\s+(?:on|in)\s+spotify\s*[.!?]*$/i

const SPOTIFY_PAUSE_REGEX =
  /^(?:please\s+)?(?:pause|stop)\s+(?:the\s+)?(?:spotify|music|song|playback)\s*[.!?]*$/i

const SPOTIFY_NEXT_REGEX =
  /^(?:please\s+)?(?:next|skip)(?:\s+(?:the\s+)?(?:song|track))(?:\s+on\s+spotify)?\s*[.!?]*$/i

const SPOTIFY_PREV_REGEX =
  /^(?:please\s+)?(?:previous|prev)(?:\s+(?:the\s+)?(?:song|track))(?:\s+on\s+spotify)?\s*[.!?]*$/i

// Apple Notes deterministic patterns
const NOTES_TITLED_REGEX =
  /^(?:please\s+)?(?:create|write|make)\s+(?:a\s+)?note\s+titled\s+([^:]+?)\s*:\s*([\s\S]+)$/i

const NOTES_QUICK_REGEX =
  /^(?:please\s+)?(?:(?:write|create|make|take)\s+(?:a\s+)?note|note\s+down)(?:\s+(?:saying|that))?\s+([\s\S]+)$/i

const NOTES_LIST_REGEX =
  /^(?:please\s+)?(?:list|show|read|check)\s+(?:my\s+)?(?:recent\s+)?(?:apple\s+)?notes\s*[.?!]*$/i

// Reminders & Calendar deterministic patterns
const REMIND_WITH_OFFSET_REGEX =
  /^(?:please\s+)?remind\s+me\s+to\s+(.+?)\s+in\s+(\d{1,4})\s+(?:min|mins|minute|minutes)\s*[.!?]*$/i

const REMIND_SIMPLE_REGEX =
  /^(?:please\s+)?remind\s+me\s+to\s+(.+?)\s*[.!?]*$/i

const CALENDAR_SCHEDULE_REGEX =
  /^(?:please\s+)?schedule\s+(?:a\s+|an\s+|the\s+)?(.+?)\s+in\s+(\d{1,4})\s+(?:min|mins|minute|minutes)\s*[.!?]*$/i

// Browser Search & Active Tab deterministic patterns
const BROWSER_SEARCH_REGEX =
  /^(?:please\s+)?search\s+(?:for\s+)?(.+?)\s+(?:on|in)\s+(chrome|google\s+chrome|safari)\s*[.!?]*$/i

const GOOGLE_SEARCH_REGEX =
  /^(?:please\s+)?google(?:\s+search)?\s+(.+?)\s*[.!?]*$/i

const ACTIVE_TAB_REGEX =
  /^(?:please\s+)?(?:what(?:'s|\s+is)\s+(?:open\s+in|the\s+active\s+tab\s+(?:in|on))|get\s+active\s+tab\s+(?:in|on)|active\s+tab\s+(?:in|on))\s+(chrome|google\s+chrome|safari)\s*[.?!]*$/i

// Clipboard & Finder deterministic patterns
const CLIPBOARD_COPY_REGEX =
  /^(?:please\s+)?copy\s+([\s\S]+?)\s+to\s+(?:the\s+)?clipboard\s*[.!?]*$/i

const CLIPBOARD_READ_REGEX =
  /^(?:please\s+)?(?:what(?:'s|\s+is)\s+in\s+my\s+clipboard|read\s+(?:my\s+)?clipboard|get\s+(?:my\s+)?clipboard|show\s+(?:my\s+)?clipboard)\s*[.?!]*$/i

const FINDER_FOLDER_REGEX =
  /^(?:please\s+)?(?:open|reveal)\s+(?:my\s+|the\s+)?(workspace|downloads|desktop|documents)(?:\s+folder|\s+in\s+finder)?\s*[.!?]*$/i

// Workspace Terminal checks
const WORKSPACE_GIT_STATUS_REGEX =
  /^(?:please\s+)?(?:check\s+)?(?:the\s+)?workspace\s+git\s+status\s*[.!?]*$/i

const WORKSPACE_LIST_FILES_REGEX =
  /^(?:please\s+)?(?:list|show)\s+(?:my\s+|the\s+)?workspace\s+files\s*[.!?]*$/i

const WORKSPACE_BUILD_REGEX =
  /^(?:please\s+)?(?:run|check)\s+(?:the\s+)?workspace\s+build\s*[.!?]*$/i

// Legacy / Core app launch & quit & volume & telemetry (English + Hindi/Hinglish)
// [JARVIS-V2-FINAL-DEPLOY]: Dynamically route ANY installed macOS app launch/quit & strip leading wake words
const WAKE_WORD_PREFIX_REGEX =
  /^(?:hey\s+jarvis|jarvis|please|can\s+you|could\s+you|zara|bhai)[,\s]+/i

const OPEN_ANY_APP_EN_REGEX =
  /^(?:open|launch|start)\s+([a-zA-Z0-9 ._-]{1,48}?)(?:\s+app)?\s*[.!?]*$/i

const OPEN_ANY_APP_HI_REGEX =
  /^([a-zA-Z0-9 ._-]{1,48}?)\s+(?:kholo|open\s+karo|chalu\s+karo|start\s+karo)\s*[.!?]*$/i

const QUIT_ANY_APP_EN_REGEX =
  /^(?:close|quit|exit)\s+([a-zA-Z0-9 ._-]{1,48}?)(?:\s+app)?\s*[.!?]*$/i

const QUIT_ANY_APP_HI_REGEX =
  /^([a-zA-Z0-9 ._-]{1,48}?)\s+(?:band\s+karo|close\s+karo)\s*[.!?]*$/i

const SAFE_COMMAND_DIRECT_REGEX =
  /^(?:pmset\s+-g\s+batt|sw_vers|df\s+-h|uptime|whoami|pwd|node\s+-v|python3?\s+--version|git\s+log(?:\s+-[a-zA-Z0-9_-]+(?:\s+\d+)?)?|npm\s+test)\s*[.!?]*$/i

const SAFE_COMMAND_EXPLICIT_REGEX =
  /^(?:run\s+command|execute\s+command|run\s+terminal|shell)\s+([\s\S]+)$/i

const SET_VOLUME_REGEX =
  /^(?:please\s+)?(?:set\s+(?:the\s+|system\s+)?)?volume(?:\s+to)?\s+(\d{1,3})\s*%?\s*[.!?]*$/i

const MUTE_REGEX =
  /^(?:please\s+)?(?:mute(?:\s+(?:the\s+)?(?:volume|audio|sound|mac|system))?|volume\s+mute)\s*[.!?]*$/i

const UNMUTE_REGEX =
  /^(?:please\s+)?(?:unmute(?:\s+(?:the\s+)?(?:volume|audio|sound|mac|system))?|volume\s+unmute)\s*[.!?]*$/i

const TELEMETRY_REGEX =
  /^(?:please\s+)?(?:(?:show|check|get|give\s+me)\s+(?:my\s+|the\s+)?)?(system\s+status|system\s+telemetry|telemetry|cpu(?:\s+usage|\s+stats|\s+status)?|ram(?:\s+usage|\s+stats|\s+status)?|memory(?:\s+usage|\s+stats|\s+status)?|device\s+status)\s*[.!?]*$/i

// [JARVIS-V2-MEMORY-EDGE]: Guard against accidentally firing macOS/app actions on questions ("How does Spotify AppleScript work?")
const INTERROGATIVE_START_REGEX =
  /^(?:how|why|what|when|where|which|who|whom|explain|describe|tell\s+me|can\s+you\s+(?:tell|explain)|could\s+you\s+(?:explain|describe)|does|do\s+i|is\s+it|are\s+there|kya|kaise|kyun|kyu|kab|kahan|kaun|samjhao|batao)\b/i

const INTERROGATIVE_PHRASE_REGEX =
  /\b(?:how\s+do|how\s+to|how\s+does|why\s+does|what\s+is|what\s+are|explain\s+how|kaise\s+kare|kaise\s+kaam)\b/i

export function stripWakeWords(message = '') {
  let current = String(message || '').trim()
  for (let i = 0; i < 3; i++) {
    const next = current.replace(WAKE_WORD_PREFIX_REGEX, '').trim()
    if (!next || next === current) break
    current = next
  }
  return current
}

export function hasInterrogativeIntent(message = '') {
  const raw = String(message || '').trim()
  const normalized = stripWakeWords(raw)
  if (!raw) return false
  return (
    raw.includes('?') ||
    INTERROGATIVE_START_REGEX.test(raw) ||
    INTERROGATIVE_PHRASE_REGEX.test(raw) ||
    INTERROGATIVE_START_REGEX.test(normalized) ||
    INTERROGATIVE_PHRASE_REGEX.test(normalized)
  )
}

export function parseDirectCommand(message = '') {
  if (typeof message !== 'string') return null
  const rawTrimmed = message.trim()
  if (!rawTrimmed || rawTrimmed.length > 800) return null

  const trimmed = stripWakeWords(rawTrimmed)

  // Allow explicit clipboard/active-tab read questions before general interrogative guard
  const activeTabMatch = trimmed.match(ACTIVE_TAB_REGEX)
  if (activeTabMatch) {
    const targetApp = activeTabMatch[1].toLowerCase().includes('safari') ? 'safari' : 'chrome'
    return {
      toolName: 'run_app_action',
      args: {
        app: targetApp,
        action: 'get_active_tab',
        params: {},
      },
    }
  }

  if (CLIPBOARD_READ_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'clipboard', action: 'get_clipboard', params: {} },
    }
  }

  // [JARVIS-V2-MEMORY-EDGE]: Route questions & explanations straight to conversational Gemini (never trigger host actions)
  if (hasInterrogativeIntent(rawTrimmed)) {
    return null
  }

  const urlMatch = trimmed.match(URL_COMMAND_REGEX)
  if (urlMatch) {
    return {
      toolName: 'open_web_url',
      args: { url: urlMatch[1] },
    }
  }

  // 1. Spotify inside-app fast paths
  if (SPOTIFY_RESUME_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'spotify', action: 'play', params: {} },
    }
  }

  const spotifyPlayMatch = trimmed.match(SPOTIFY_PLAY_QUERY_REGEX)
  if (spotifyPlayMatch && spotifyPlayMatch[1]) {
    const query = spotifyPlayMatch[1].replace(/\b(?:song|track)\s*$/i, '').trim()
    return {
      toolName: 'run_app_action',
      args: { app: 'spotify', action: 'search_and_open', params: { query } },
    }
  }

  if (SPOTIFY_PAUSE_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'spotify', action: 'pause', params: {} },
    }
  }

  if (SPOTIFY_NEXT_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'spotify', action: 'next', params: {} },
    }
  }

  if (SPOTIFY_PREV_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'spotify', action: 'previous', params: {} },
    }
  }

  // 2. Apple Notes fast paths
  const titledNoteMatch = trimmed.match(NOTES_TITLED_REGEX)
  if (titledNoteMatch) {
    return {
      toolName: 'run_app_action',
      args: {
        app: 'notes',
        action: 'create_note',
        params: {
          title: titledNoteMatch[1].trim(),
          body: titledNoteMatch[2].trim(),
        },
      },
    }
  }

  const quickNoteMatch = trimmed.match(NOTES_QUICK_REGEX)
  if (quickNoteMatch && quickNoteMatch[1]) {
    const body = quickNoteMatch[1].trim()
    const words = body.split(/\s+/).slice(0, 5).join(' ')
    const derivedTitle = words.length > 36 ? `${words.slice(0, 36).trim()}...` : words || 'JARVIS Note'
    return {
      toolName: 'run_app_action',
      args: {
        app: 'notes',
        action: 'create_note',
        params: { title: derivedTitle, body },
      },
    }
  }

  if (NOTES_LIST_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'notes', action: 'list_recent_notes', params: {} },
    }
  }

  // 3. Reminders & Calendar fast paths
  const remindOffsetMatch = trimmed.match(REMIND_WITH_OFFSET_REGEX)
  if (remindOffsetMatch) {
    return {
      toolName: 'run_app_action',
      args: {
        app: 'reminders',
        action: 'create_reminder',
        params: {
          title: remindOffsetMatch[1].trim(),
          dueMinutesFromNow: Number(remindOffsetMatch[2]),
        },
      },
    }
  }

  const remindSimpleMatch = trimmed.match(REMIND_SIMPLE_REGEX)
  if (remindSimpleMatch && remindSimpleMatch[1]) {
    return {
      toolName: 'run_app_action',
      args: {
        app: 'reminders',
        action: 'create_reminder',
        params: { title: remindSimpleMatch[1].trim() },
      },
    }
  }

  const calendarMatch = trimmed.match(CALENDAR_SCHEDULE_REGEX)
  if (calendarMatch) {
    return {
      toolName: 'run_app_action',
      args: {
        app: 'calendar',
        action: 'create_event',
        params: {
          title: calendarMatch[1].trim(),
          startOffsetMinutes: Number(calendarMatch[2]),
          durationMinutes: 60,
        },
      },
    }
  }

  // 4. Browser Search & Active Tab fast paths
  const browserSearchMatch = trimmed.match(BROWSER_SEARCH_REGEX)
  if (browserSearchMatch) {
    const targetApp = browserSearchMatch[2].toLowerCase().includes('safari') ? 'safari' : 'chrome'
    return {
      toolName: 'run_app_action',
      args: {
        app: targetApp,
        action: 'google_search',
        params: { query: browserSearchMatch[1].trim() },
      },
    }
  }

  const googleSearchMatch = trimmed.match(GOOGLE_SEARCH_REGEX)
  if (googleSearchMatch && googleSearchMatch[1]) {
    return {
      toolName: 'run_app_action',
      args: {
        app: 'chrome',
        action: 'google_search',
        params: { query: googleSearchMatch[1].trim() },
      },
    }
  }

  // 5. Clipboard Copy & Finder fast paths
  const clipboardCopyMatch = trimmed.match(CLIPBOARD_COPY_REGEX)
  if (clipboardCopyMatch && clipboardCopyMatch[1]) {
    return {
      toolName: 'run_app_action',
      args: {
        app: 'clipboard',
        action: 'set_clipboard',
        params: { text: clipboardCopyMatch[1].trim() },
      },
    }
  }

  const finderMatch = trimmed.match(FINDER_FOLDER_REGEX)
  if (finderMatch) {
    const folder = finderMatch[1].toLowerCase()
    return {
      toolName: 'run_app_action',
      args: {
        app: 'finder',
        action: folder === 'workspace' ? 'reveal_workspace' : 'open_folder',
        params: { folder },
      },
    }
  }

  // 6. Safe Workspace Terminal checks
  if (WORKSPACE_GIT_STATUS_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'terminal', action: 'run_workspace_check', params: { command: 'git status' } },
    }
  }

  if (WORKSPACE_LIST_FILES_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'terminal', action: 'run_workspace_check', params: { command: 'ls -la' } },
    }
  }

  if (WORKSPACE_BUILD_REGEX.test(trimmed)) {
    return {
      toolName: 'run_app_action',
      args: { app: 'terminal', action: 'run_workspace_check', params: { command: 'npm run build' } },
    }
  }

  // 7. Dynamic installed-app open/quit (English + Hindi/Hinglish), safe commands, volume & system telemetry
  if (SAFE_COMMAND_DIRECT_REGEX.test(trimmed)) {
    return {
      toolName: 'run_safe_command',
      args: { command: trimmed.replace(/[.!?]+$/, '').trim() },
    }
  }

  const explicitCmdMatch = trimmed.match(SAFE_COMMAND_EXPLICIT_REGEX)
  if (explicitCmdMatch?.[1]) {
    return {
      toolName: 'run_safe_command',
      args: { command: explicitCmdMatch[1].trim() },
    }
  }

  const openEnMatch = trimmed.match(OPEN_ANY_APP_EN_REGEX)
  if (openEnMatch?.[1]) {
    return {
      toolName: 'control_mac_system',
      args: { action: 'open_app', value: openEnMatch[1].trim() },
    }
  }

  const openHiMatch = trimmed.match(OPEN_ANY_APP_HI_REGEX)
  if (openHiMatch?.[1]) {
    return {
      toolName: 'control_mac_system',
      args: { action: 'open_app', value: openHiMatch[1].trim() },
    }
  }

  const quitEnMatch = trimmed.match(QUIT_ANY_APP_EN_REGEX)
  if (quitEnMatch?.[1]) {
    return {
      toolName: 'control_mac_system',
      args: { action: 'quit_app', value: quitEnMatch[1].trim() },
    }
  }

  const quitHiMatch = trimmed.match(QUIT_ANY_APP_HI_REGEX)
  if (quitHiMatch?.[1]) {
    return {
      toolName: 'control_mac_system',
      args: { action: 'quit_app', value: quitHiMatch[1].trim() },
    }
  }

  const volMatch = trimmed.match(SET_VOLUME_REGEX)
  if (volMatch) {
    const level = Number(volMatch[1])
    if (Number.isInteger(level) && level >= 0 && level <= 100) {
      return {
        toolName: 'control_mac_system',
        args: { action: 'set_volume', value: level },
      }
    }
  }

  if (UNMUTE_REGEX.test(trimmed)) {
    return {
      toolName: 'control_mac_system',
      args: { action: 'unmute' },
    }
  }

  if (MUTE_REGEX.test(trimmed)) {
    return {
      toolName: 'control_mac_system',
      args: { action: 'mute' },
    }
  }

  if (TELEMETRY_REGEX.test(trimmed)) {
    return {
      toolName: 'get_system_telemetry',
      args: {},
    }
  }

  return null
}

// [JARVIS-V2-AGENT]: Intercept deterministic host commands before Gemini, returning response + device_action card with 0 API quota usage
export async function matchDirectCommand(message = '') {
  const command = parseDirectCommand(message)
  if (!command) return null

  try {
    const result = await executeDeviceTool(command.toolName, command.args)
    const card = buildDeviceActionCard({
      toolName: command.toolName,
      result,
      executionMode: 'ZERO-API LOCAL',
      index: 0,
    })

    const hindiSpeechByTool = {
      get_system_telemetry: `सिस्टम सामान्य है, ${result.cpuCores} सीपीयू कोर सक्रिय हैं और ${result.freeMemoryGb} जीबी रैम खाली है।`,
      open_web_url: 'वेबसाइट ब्राउज़र में खोल दी गई है।',
      write_code_file: 'कोड फ़ाइल आपके वर्कस्पेस में सेव कर दी गई है।',
      control_mac_system:
        command.args?.action === 'quit_app'
          ? 'ऐप को सुरक्षित रूप से बंद कर दिया गया है।'
          : 'सिस्टम कमांड सफलतापूर्वक पूरा कर दिया गया है।',
      run_safe_command: result.blocked
        ? 'सुरक्षा नीति के तहत यह कमांड ब्लॉक कर दिया गया है।'
        : 'टर्मिनल कमांड सफलतापूर्वक पूरा हो गया है।',
      run_app_action: `${command.args?.app || 'ऐप'} एक्शन पूरा हो गया है।`,
    }

    return {
      reply: result.summary || 'Direct host command executed.',
      speechText: hindiSpeechByTool[command.toolName] || 'कमांड पूरा हो गया है।',
      mood: result.ok === false ? 'alert' : 'happy',
      panels: [card],
      executionMode: 'ZERO-API LOCAL',
      geminiCalls: 0,
    }
  } catch (err) {
    return {
      reply: err.message || 'Unable to execute direct host command.',
      mood: 'alert',
      panels: [
        {
          id: `card-action-err-${Date.now()}`,
          category: 'device_action',
          tag: 'HOST ACTION',
          size: 'full',
          executionMode: 'ZERO-API LOCAL',
          toolName: command.toolName,
          title: 'Host Command Blocked or Failed',
          subtitle: 'Local Intent Router',
          text: err.message || 'Execution failed.',
          metrics: 'FAILED',
          codePreview: JSON.stringify(command, null, 2),
          language: 'json',
          url: '',
          imageUrl: null,
          rating: null,
          releaseYear: null,
          backdropUrl: null,
        },
      ],
      executionMode: 'ZERO-API LOCAL',
      geminiCalls: 0,
    }
  }
}
