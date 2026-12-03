// [JARVIS-V2-AGENT]: Sandboxed macOS device & workspace agent service (strict ~/JARVIS_Workspace containment + allowlisted osascript + validated HTTPS URLs)
// [JARVIS-V2-MULTIAPP]: Multi-app inside-app action engine for Spotify, Apple Notes, Reminders, Calendar, Chrome, Safari, Finder, Clipboard & Workspace Terminal
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { searchLiveWeb } from './webSearchService.js'

const execFileAsync = promisify(execFile)

export const WORKSPACE_ROOT = path.join(os.homedir(), 'JARVIS_Workspace')
export const WORKSPACE_DIR = WORKSPACE_ROOT

// [JARVIS-V2-AGENT]: Strictly allowlisted macOS applications & aliases (supplemented dynamically by resolveInstalledMacApp)
// [JARVIS-V2-FINAL-DEPLOY]: Dynamic .app bundle discovery + security-blocked system utilities
export const ALLOWED_APPS = Object.freeze({
  vlc: 'VLC',
  'vlc media player': 'VLC',
  chrome: 'Google Chrome',
  'google chrome': 'Google Chrome',
  safari: 'Safari',
  'vs code': 'Visual Studio Code',
  vscode: 'Visual Studio Code',
  'visual studio code': 'Visual Studio Code',
  code: 'Visual Studio Code',
  spotify: 'Spotify',
  terminal: 'Terminal',
  finder: 'Finder',
  notes: 'Notes',
  'apple notes': 'Notes',
  calendar: 'Calendar',
  reminders: 'Reminders',
  settings: 'System Settings',
  'system settings': 'System Settings',
  'system preferences': 'System Settings',
  whatsapp: 'WhatsApp',
  calculator: 'Calculator',
  preview: 'Preview',
  messages: 'Messages',
  mail: 'Mail',
  facetime: 'FaceTime',
  photos: 'Photos',
  music: 'Music',
  xcode: 'Xcode',
  slack: 'Slack',
  discord: 'Discord',
  zoom: 'zoom.us',
})

const BLOCKED_SYSTEM_UTILITIES = new Set([
  'disk utility',
  'erase assistant',
  'migration assistant',
  'keychain access',
])

const APP_DISCOVERY_DIRS = [
  '/Applications',
  '/System/Applications',
  '/System/Applications/Utilities',
  path.join(os.homedir(), 'Applications'),
]

const APP_CACHE_TTL_MS = 5 * 60 * 1000
let installedAppsCache = { expiresAt: 0, byNormalized: new Map() }

function normalizeAppLookupKey(name = '') {
  return String(name || '')
    .trim()
    .replace(/\.app$/i, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

async function scanAppsDirectoryFallback() {
  const results = []
  for (const dir of APP_DISCOVERY_DIRS) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true })
      for (const entry of entries) {
        if (entry.name.endsWith('.app')) {
          results.push(path.join(dir, entry.name))
        } else if (entry.isDirectory() && dir === '/Applications') {
          try {
            const sub = await fs.readdir(path.join(dir, entry.name), { withFileTypes: true })
            for (const nested of sub) {
              if (nested.name.endsWith('.app')) {
                results.push(path.join(dir, entry.name, nested.name))
              }
            }
          } catch {
            // Ignore unreadable subdirectories
          }
        }
      }
    } catch {
      // Ignore missing app directories cleanly
    }
  }
  return results
}

async function getInstalledAppsMap() {
  if (Date.now() < installedAppsCache.expiresAt && installedAppsCache.byNormalized.size > 0) {
    return installedAppsCache.byNormalized
  }

  let appPaths = []
  if (process.platform === 'darwin') {
    try {
      const { stdout } = await execFileAsync(
        'mdfind',
        ['kMDItemContentType == "com.apple.application-bundle"'],
        { timeout: 6000, maxBuffer: 1024 * 1024 }
      )
      appPaths = String(stdout || '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.endsWith('.app') && !line.includes('/Contents/'))
    } catch {
      appPaths = []
    }
  }

  if (appPaths.length === 0) {
    appPaths = await scanAppsDirectoryFallback()
  }

  const byNormalized = new Map()
  for (const appPath of appPaths) {
    const base = path.basename(appPath, '.app')
    const key = normalizeAppLookupKey(base)
    if (!key) continue
    if (!byNormalized.has(key) || appPath.startsWith('/Applications/') || appPath.startsWith('/System/Applications/')) {
      byNormalized.set(key, { bundleName: base, appPath })
    }
  }

  installedAppsCache = {
    expiresAt: Date.now() + APP_CACHE_TTL_MS,
    byNormalized,
  }
  return byNormalized
}

// [JARVIS-V2-FINAL-DEPLOY]: Dynamically resolve any installed macOS .app bundle with strict input & utility blocklist validation
export async function resolveInstalledMacApp(queryName = '') {
  const raw = String(queryName || '').trim()
  if (!/^[a-zA-Z0-9 ._-]{1,64}$/.test(raw) || raw.includes('..') || raw.includes('/') || raw.includes('\\')) {
    throw new Error(`Security blocked: Invalid application name "${raw}".`)
  }

  const normalizedQuery = normalizeAppLookupKey(raw)
  const aliasedName = ALLOWED_APPS[normalizedQuery] || raw
  const normalizedAlias = normalizeAppLookupKey(aliasedName)

  if (BLOCKED_SYSTEM_UTILITIES.has(normalizedQuery) || BLOCKED_SYSTEM_UTILITIES.has(normalizedAlias)) {
    throw new Error(
      `Security blocked: "${aliasedName}" is a restricted macOS system utility and cannot be launched remotely.`
    )
  }

  const installedMap = await getInstalledAppsMap()

  const exactHit = installedMap.get(normalizedAlias) || installedMap.get(normalizedQuery)
  if (exactHit) {
    if (BLOCKED_SYSTEM_UTILITIES.has(normalizeAppLookupKey(exactHit.bundleName))) {
      throw new Error(`Security blocked: "${exactHit.bundleName}" is a restricted macOS system utility.`)
    }
    return exactHit
  }

  const compactTarget = normalizedAlias.replace(/[\s._-]+/g, '')
  for (const [key, entry] of installedMap.entries()) {
    const compactEntry = key.replace(/[\s._-]+/g, '')
    if (compactEntry === compactTarget || key.startsWith(`${normalizedAlias} `) || key.includes(normalizedAlias)) {
      if (BLOCKED_SYSTEM_UTILITIES.has(key)) {
        throw new Error(`Security blocked: "${entry.bundleName}" is a restricted macOS system utility.`)
      }
      return entry
    }
  }

  return null
}

// [JARVIS-V2-MULTIAPP]: Strictly allowlisted Finder directories
export const ALLOWED_FINDER_DIRS = Object.freeze({
  workspace: WORKSPACE_ROOT,
  downloads: path.join(os.homedir(), 'Downloads'),
  desktop: path.join(os.homedir(), 'Desktop'),
  documents: path.join(os.homedir(), 'Documents'),
})

// [JARVIS-V2-MULTIAPP]: Strictly allowlisted read/build checks inside ~/JARVIS_Workspace (no shell metacharacters, no destructive commands)
const ALLOWED_WORKSPACE_COMMANDS = Object.freeze({
  'git status': { bin: 'git', args: ['status'], display: 'git status' },
  git_status: { bin: 'git', args: ['status'], display: 'git status' },
  'npm run build': { bin: 'npm', args: ['run', 'build'], display: 'npm run build' },
  npm_build: { bin: 'npm', args: ['run', 'build'], display: 'npm run build' },
  'ls -la': { bin: 'ls', args: ['-la'], display: 'ls -la' },
  ls: { bin: 'ls', args: ['-la'], display: 'ls -la' },
  'node -v': { bin: 'node', args: ['-v'], display: 'node -v' },
})

const MAX_FILE_BYTES = 512 * 1024 // 512 KB cap for workspace code files
const GENERIC_SPOTIFY_PHRASES = new Set(['', 'song', 'a song', 'music', 'some music', 'track', 'spotify', 'resume'])

function sanitizeSingleLineText(input = '', maxLen = 200) {
  return String(input || '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

// [JARVIS-V2-MULTIAPP]: Escape HTML entities safely before constructing Apple Notes rich-text HTML body
function escapeHtml(text = '') {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// [JARVIS-V2-MULTIAPP]: Translate macOS AppleScript & TCC (-1743 / -600) errors cleanly without exposing raw AppleScript
export function formatMacAutomationError(err, appName = 'macOS App') {
  const rawDetails = [err?.stderr, err?.stdout, err?.message].filter(Boolean).join('\n').trim()
  console.error(`[JARVIS-V2-MULTIAPP] macOS automation error (${appName}):`, rawDetails || err)

  if (/-1743\b|Not authorized to send Apple events/i.test(rawDetails)) {
    return `macOS Privacy block: Grant Automation permission for ${appName} in System Settings → Privacy & Security → Automation, then retry.`
  }

  if (/-600\b|Application isn['’]?t running/i.test(rawDetails)) {
    return `${appName} is not currently running. Launch ${appName} and retry.`
  }

  if (/NO_WRITABLE_CALENDAR/.test(rawDetails)) {
    return 'No writable calendar was found in Apple Calendar. Enable a local or iCloud calendar and retry.'
  }

  if (/-1728\b/.test(rawDetails)) {
    return `${appName} could not access the requested window or folder right now.`
  }

  return `${appName} automation failed. Check that ${appName} is open and Automation permissions are enabled.`
}

async function pathExists(targetPath) {
  try {
    await fs.access(targetPath)
    return true
  } catch {
    return false
  }
}

async function isAppRunning(processName) {
  try {
    await execFileAsync('pgrep', ['-x', processName], { timeout: 2000 })
    return true
  } catch {
    return false
  }
}

async function ensureAppRunning(appName, processName = appName, waitMs = 1200) {
  if (await isAppRunning(processName)) return false
  await execFileAsync('open', ['-a', appName], { timeout: 5000 })
  await new Promise((resolve) => setTimeout(resolve, waitMs))
  return true
}

// [JARVIS-V2-MULTIAPP]: Execute AppleScript safely passing all dynamic text via `on run argv`, with -600 cold-start retry & TCC error translation
async function runAppleScript(script, argv = [], timeout = 6000, options = {}) {
  const { appName = 'macOS App', autoLaunchApp = null, processName = autoLaunchApp } = options
  try {
    const { stdout, stderr } = await execFileAsync('osascript', ['-e', script, ...argv], { timeout })
    return {
      stdout: String(stdout || '').trim(),
      stderr: String(stderr || '').trim(),
    }
  } catch (err) {
    const rawMsg = [err?.stderr, err?.message].filter(Boolean).join('\n')
    const isNotRunning = /-600\b|Application isn['’]?t running/i.test(rawMsg)

    if (isNotRunning && autoLaunchApp) {
      try {
        await ensureAppRunning(autoLaunchApp, processName || autoLaunchApp, 1200)
        const { stdout, stderr } = await execFileAsync('osascript', ['-e', script, ...argv], { timeout })
        return {
          stdout: String(stdout || '').trim(),
          stderr: String(stderr || '').trim(),
        }
      } catch (retryErr) {
        throw new Error(formatMacAutomationError(retryErr, appName))
      }
    }

    throw new Error(formatMacAutomationError(err, appName))
  }
}

// [JARVIS-V2-MULTIAPP]: Shared strict https:// URL validator for open_web_url & browser open_tab
function validateHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('A valid https:// URL is required.')
  }
  const trimmed = rawUrl.trim()
  if (trimmed.length > 2048 || /\s/.test(trimmed)) {
    throw new Error('Invalid URL format.')
  }
  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('Malformed URL.')
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Security blocked: Only https:// URLs are allowed.')
  }
  return parsed
}

// [JARVIS-V2-AGENT]: Resolve an exact spotify:track:<id> URI zero-key via web search for direct desktop playback
async function resolveSpotifyTrack(query) {
  try {
    const res = await Promise.race([
      searchLiveWeb(`site:open.spotify.com/track ${query}`),
      new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
    ])
    const results = Array.isArray(res?.results) ? res.results : []
    for (const item of results) {
      const match = String(item?.url || '').match(/open\.spotify\.com\/(track|album|playlist)\/([A-Za-z0-9]+)/i)
      if (match) {
        const cleanTitle = String(item.title || query)
          .replace(/\s*\|\s*Spotify$/i, '')
          .replace(/\s*-\s*song(?: and lyrics)? by\s+/i, ' by ')
          .trim()
        return {
          uri: `spotify:${match[1].toLowerCase()}:${match[2]}`,
          url: item.url,
          title: cleanTitle,
        }
      }
    }
    return null
  } catch {
    return null
  }
}

// [JARVIS-V2-AGENT]: Strict path containment inside ~/JARVIS_Workspace blocking ../ traversal, ~, and absolute escapes
async function resolveSandboxedWorkspacePath(rawFilename) {
  if (typeof rawFilename !== 'string' || !rawFilename.trim()) {
    throw new Error('filename is required and must be a non-empty relative path.')
  }

  const trimmed = rawFilename.trim()
  if (trimmed.includes('\0') || path.isAbsolute(trimmed) || trimmed.startsWith('~')) {
    throw new Error('Security blocked: Only relative file paths inside ~/JARVIS_Workspace are allowed.')
  }

  const normalizedRel = path.normalize(trimmed)
  if (normalizedRel === '.' || normalizedRel.startsWith('..') || path.isAbsolute(normalizedRel)) {
    throw new Error('Security blocked: Directory traversal outside ~/JARVIS_Workspace is forbidden.')
  }

  await fs.mkdir(WORKSPACE_ROOT, { recursive: true })
  const workspaceRealRoot = await fs.realpath(WORKSPACE_ROOT)
  const targetPath = path.resolve(workspaceRealRoot, normalizedRel)
  const relFromRoot = path.relative(workspaceRealRoot, targetPath)

  if (!relFromRoot || relFromRoot.startsWith('..') || path.isAbsolute(relFromRoot)) {
    throw new Error('Security blocked: Resolved path escapes ~/JARVIS_Workspace.')
  }

  // Ensure parent directory hierarchy exists and does not resolve outside workspace via symlink
  const parentDir = path.dirname(targetPath)
  await fs.mkdir(parentDir, { recursive: true })
  const parentReal = await fs.realpath(parentDir)
  const parentRel = path.relative(workspaceRealRoot, parentReal)
  if (parentRel.startsWith('..') || path.isAbsolute(parentRel)) {
    throw new Error('Security blocked: Symlink escape outside ~/JARVIS_Workspace detected.')
  }

  return {
    fullPath: targetPath,
    relativePath: relFromRoot,
  }
}

function inferLanguageFromFilename(filename = '', explicitLanguage = '') {
  if (explicitLanguage && typeof explicitLanguage === 'string' && explicitLanguage.trim()) {
    return explicitLanguage.trim().toLowerCase()
  }
  const ext = path.extname(filename).toLowerCase()
  const extMap = {
    '.js': 'javascript',
    '.mjs': 'javascript',
    '.cjs': 'javascript',
    '.jsx': 'jsx',
    '.ts': 'typescript',
    '.tsx': 'tsx',
    '.py': 'python',
    '.sh': 'bash',
    '.json': 'json',
    '.html': 'html',
    '.css': 'css',
    '.md': 'markdown',
    '.sql': 'sql',
    '.go': 'go',
    '.rs': 'rust',
  }
  return extMap[ext] || 'text'
}

// 1. write_code_file({ filename, language, content, openInEditor })
export async function writeCodeFile({ filename, language = '', content = '', openInEditor = false } = {}) {
  if (typeof content !== 'string') {
    throw new Error('content must be a string.')
  }
  if (Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES) {
    throw new Error('File content exceeds 512 KB workspace limit.')
  }

  const { fullPath, relativePath } = await resolveSandboxedWorkspacePath(filename)
  await fs.writeFile(fullPath, content, 'utf8')

  let editorOpened = false
  if (openInEditor) {
    try {
      await execFileAsync('code', [fullPath], { timeout: 5000 })
      editorOpened = true
    } catch {
      editorOpened = false
    }
  }

  const resolvedLanguage = inferLanguageFromFilename(relativePath, language)
  const bytesWritten = Buffer.byteLength(content, 'utf8')
  const linesCount = content === '' ? 0 : content.split(/\r?\n/).length

  return {
    ok: true,
    tool: 'write_code_file',
    filename: relativePath,
    fullPath,
    language: resolvedLanguage,
    bytesWritten,
    linesCount,
    codeContent: content,
    openInEditorRequested: Boolean(openInEditor),
    editorOpened,
    summary: editorOpened
      ? `Saved ${relativePath} inside JARVIS_Workspace and opened it in VS Code.`
      : `Saved ${relativePath} inside JARVIS_Workspace (${linesCount} lines).`,
  }
}

// [JARVIS-V2-MULTIAPP]: Per-app inside-app action handlers cleanly modularized by target app
async function handleSpotifyAction(action, params = {}) {
  const normalized = String(action || 'play').trim().toLowerCase()

  if (normalized === 'play') {
    await ensureAppRunning('Spotify', 'Spotify', 1200)
    await runAppleScript(
      'tell application "Spotify"\nactivate\ndelay 0.3\nplay\nend tell',
      [],
      6000,
      { appName: 'Spotify', autoLaunchApp: 'Spotify' }
    )
    return {
      ok: true,
      app: 'spotify',
      action: 'play',
      title: 'Spotify Playing',
      subtitle: 'Spotify Desktop Playback',
      metrics: 'PLAYING',
      codePreview: 'osascript: tell application "Spotify" to play',
      language: 'applescript',
      summary: 'Started Spotify playback.',
    }
  }

  if (normalized === 'pause') {
    if (!(await isAppRunning('Spotify'))) {
      return {
        ok: true,
        app: 'spotify',
        action: 'pause',
        title: 'Spotify Not Running',
        subtitle: 'Spotify Desktop Playback',
        metrics: 'NOT RUNNING',
        codePreview: 'Spotify is not currently running.',
        language: 'text',
        summary: 'Spotify is not currently running.',
      }
    }
    await runAppleScript('tell application "Spotify" to pause', [], 5000, { appName: 'Spotify' })
    return {
      ok: true,
      app: 'spotify',
      action: 'pause',
      title: 'Spotify Paused',
      subtitle: 'Spotify Desktop Playback',
      metrics: 'PAUSED',
      codePreview: 'osascript: tell application "Spotify" to pause',
      language: 'applescript',
      summary: 'Paused Spotify playback.',
    }
  }

  if (normalized === 'toggle') {
    if (!(await isAppRunning('Spotify'))) {
      await ensureAppRunning('Spotify', 'Spotify', 1200)
      await runAppleScript('tell application "Spotify" to play', [], 5000, { appName: 'Spotify' })
      return {
        ok: true,
        app: 'spotify',
        action: 'toggle',
        title: 'Spotify Launched & Playing',
        subtitle: 'Spotify Desktop Playback',
        metrics: 'PLAYING',
        codePreview: 'open -a Spotify && tell application "Spotify" to play',
        language: 'applescript',
        summary: 'Launched Spotify and started playback.',
      }
    }
    await runAppleScript('tell application "Spotify" to playpause', [], 5000, { appName: 'Spotify' })
    return {
      ok: true,
      app: 'spotify',
      action: 'toggle',
      title: 'Spotify Playback Toggled',
      subtitle: 'Spotify Desktop Playback',
      metrics: 'PLAY/PAUSE',
      codePreview: 'osascript: tell application "Spotify" to playpause',
      language: 'applescript',
      summary: 'Toggled Spotify play/pause state.',
    }
  }

  if (normalized === 'next' || normalized === 'previous') {
    if (!(await isAppRunning('Spotify'))) {
      return {
        ok: true,
        app: 'spotify',
        action: normalized,
        title: 'Spotify Not Running',
        subtitle: 'Spotify Desktop Playback',
        metrics: 'NOT RUNNING',
        codePreview: 'Launch Spotify first to skip tracks.',
        language: 'text',
        summary: 'Spotify is not currently running.',
      }
    }
    const script =
      normalized === 'next'
        ? 'tell application "Spotify" to next track'
        : 'tell application "Spotify" to previous track'
    await runAppleScript(script, [], 5000, { appName: 'Spotify' })
    return {
      ok: true,
      app: 'spotify',
      action: normalized,
      title: normalized === 'next' ? 'Skipped to Next Track' : 'Returned to Previous Track',
      subtitle: 'Spotify Desktop Playback',
      metrics: normalized === 'next' ? 'NEXT TRACK' : 'PREVIOUS TRACK',
      codePreview: `osascript: ${script}`,
      language: 'applescript',
      summary:
        normalized === 'next'
          ? 'Skipped to the next song on Spotify.'
          : 'Returned to the previous song on Spotify.',
    }
  }

  if (normalized === 'play_track_uri') {
    const uri = String(params?.uri || '').trim()
    if (!/^spotify:(track|playlist|album):[A-Za-z0-9]+$/i.test(uri)) {
      throw new Error('Spotify URI must start with spotify:track:, spotify:playlist:, or spotify:album:.')
    }
    await ensureAppRunning('Spotify', 'Spotify', 1200)
    await runAppleScript(
      'on run argv\ntell application "Spotify"\nactivate\ndelay 0.3\nplay track (item 1 of argv)\nend tell\nend run',
      [uri],
      7000,
      { appName: 'Spotify', autoLaunchApp: 'Spotify' }
    )
    return {
      ok: true,
      app: 'spotify',
      action: 'play_track_uri',
      uri,
      title: 'Playing Spotify Track URI',
      subtitle: uri,
      metrics: 'SPOTIFY PLAYING',
      codePreview: `osascript: play track "${uri}"`,
      language: 'applescript',
      summary: `Playing ${uri} in Spotify.`,
    }
  }

  if (normalized === 'search_and_open') {
    const cleanQuery = sanitizeSingleLineText(params?.query || params?.q || '', 160)
    if (!cleanQuery) {
      throw new Error('search_and_open requires a non-empty song or artist query.')
    }
    const searchUri = `spotify:search:${encodeURIComponent(cleanQuery)}`
    await ensureAppRunning('Spotify', 'Spotify', 1200)
    await execFileAsync('open', [searchUri], { timeout: 5000 })
    await runAppleScript('tell application "Spotify" to activate', [], 5000, {
      appName: 'Spotify',
      autoLaunchApp: 'Spotify',
    })
    return {
      ok: true,
      app: 'spotify',
      action: 'search_and_open',
      query: cleanQuery,
      uri: searchUri,
      title: `Spotify Search: ${cleanQuery}`,
      subtitle: 'Spotify Desktop Search',
      metrics: 'SEARCH OPENED',
      codePreview: `open "${searchUri}"`,
      language: 'bash',
      summary: `Opened Spotify search results for "${cleanQuery}". Pick a track in Spotify to start playback (Spotify's AppleScript API requires an exact track URI for direct auto-play).`,
    }
  }

  throw new Error(
    `Unsupported Spotify action "${action}". Allowed: play, pause, toggle, next, previous, play_track_uri, search_and_open.`
  )
}

async function handleNotesAction(action, params = {}) {
  const normalized = String(action || '').trim().toLowerCase()

  if (normalized === 'create_note') {
    const rawTitle = sanitizeSingleLineText(params?.title || 'JARVIS Note', 160) || 'JARVIS Note'
    const rawBody = String(params?.body ?? params?.content ?? '').trim()
    if (!rawBody) {
      throw new Error('create_note requires a non-empty note body.')
    }
    const htmlBody = `<h1>${escapeHtml(rawTitle)}</h1><p>${escapeHtml(rawBody).replace(/\r?\n/g, '<br/>')}</p>`

    await runAppleScript(
      'on run argv\nset htmlBody to item 1 of argv\ntell application "Notes"\nactivate\ntry\ntell default account\nset newNote to make new note at folder "Notes" with properties {body:htmlBody}\nend tell\non error\nset newNote to make new note with properties {body:htmlBody}\nend try\nshow newNote\nend tell\nend run',
      [htmlBody],
      7000,
      { appName: 'Notes', autoLaunchApp: 'Notes' }
    )

    return {
      ok: true,
      app: 'notes',
      action: 'create_note',
      noteTitle: rawTitle,
      title: `Created Note: ${rawTitle}`,
      subtitle: 'Apple Notes • Default Account',
      metrics: 'NOTE CREATED',
      codePreview: `${rawTitle}\n${'-'.repeat(Math.min(rawTitle.length, 40))}\n${rawBody}`,
      language: 'markdown',
      summary: `Saved "${rawTitle}" in Apple Notes.`,
    }
  }

  if (normalized === 'list_recent_notes') {
    const { stdout } = await runAppleScript(
      'tell application "Notes"\ntry\nset noteList to every note\nset outTitles to ""\nset maxCount to count of noteList\nif maxCount > 5 then set maxCount to 5\nrepeat with i from 1 to maxCount\nset outTitles to outTitles & (name of item i of noteList) & linefeed\nend repeat\nreturn outTitles\non error\nreturn ""\nend try\nend tell',
      [],
      7000,
      { appName: 'Notes', autoLaunchApp: 'Notes' }
    )

    const titles = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 5)

    const preview =
      titles.length > 0 ? titles.map((t, i) => `${i + 1}. ${t}`).join('\n') : 'No notes found yet.'
    return {
      ok: true,
      app: 'notes',
      action: 'list_recent_notes',
      titles,
      title: `Recent Apple Notes (${titles.length})`,
      subtitle: 'Apple Notes • Default Account',
      metrics: `${titles.length} NOTES`,
      codePreview: preview,
      language: 'text',
      summary:
        titles.length > 0
          ? `Your most recent Apple Notes are: ${titles.join(', ')}.`
          : 'No notes found yet.',
    }
  }

  throw new Error(`Unsupported Notes action "${action}". Allowed: create_note, list_recent_notes.`)
}

async function handleRemindersAction(action, params = {}) {
  const normalized = String(action || '').trim().toLowerCase()
  if (normalized !== 'create_reminder') {
    throw new Error(`Unsupported Reminders action "${action}". Allowed: create_reminder.`)
  }

  const cleanTitle = sanitizeSingleLineText(params?.title || params?.task || '', 200)
  if (!cleanTitle) {
    throw new Error('create_reminder requires a reminder title.')
  }

  const mins = Number(params?.dueMinutesFromNow)
  const offsetSeconds = Number.isFinite(mins) && mins > 0 ? Math.round(mins * 60) : 0

  await runAppleScript(
    'on run argv\nset reminderTitle to item 1 of argv\nset offsetSecs to (item 2 of argv) as integer\ntell application "Reminders"\nif offsetSecs > 0 then\nset dueDate to (current date) + offsetSecs\nmake new reminder with properties {name:reminderTitle, remind me date:dueDate}\nelse\nmake new reminder with properties {name:reminderTitle}\nend if\nend tell\nend run',
    [cleanTitle, String(offsetSeconds)],
    7000,
    { appName: 'Reminders', autoLaunchApp: 'Reminders' }
  )

  return {
    ok: true,
    app: 'reminders',
    action: 'create_reminder',
    reminderTitle: cleanTitle,
    dueMinutesFromNow: offsetSeconds > 0 ? Math.round(offsetSeconds / 60) : null,
    title: `Reminder: ${cleanTitle}`,
    subtitle: 'Apple Reminders • Default List',
    metrics: offsetSeconds > 0 ? `DUE IN ${Math.round(offsetSeconds / 60)}M` : 'REMINDERS',
    codePreview:
      offsetSeconds > 0
        ? `Reminder: "${cleanTitle}"\nDue in: ${Math.round(offsetSeconds / 60)} minutes`
        : `Reminder: "${cleanTitle}"`,
    language: 'text',
    summary:
      offsetSeconds > 0
        ? `Added reminder "${cleanTitle}" due in ${Math.round(offsetSeconds / 60)} minutes.`
        : `Added reminder "${cleanTitle}" to Apple Reminders.`,
  }
}

async function handleCalendarAction(action, params = {}) {
  const normalized = String(action || '').trim().toLowerCase()
  if (normalized !== 'create_event') {
    throw new Error(`Unsupported Calendar action "${action}". Allowed: create_event.`)
  }

  const cleanTitle = sanitizeSingleLineText(params?.title || '', 180)
  if (!cleanTitle) {
    throw new Error('create_event requires an event title.')
  }

  const startMinsRaw = Number(params?.startOffsetMinutes)
  const durationMinsRaw = Number(params?.durationMinutes)
  const startMins = Number.isFinite(startMinsRaw) && startMinsRaw >= 0 ? Math.round(startMinsRaw) : 30
  const durationMins =
    Number.isFinite(durationMinsRaw) && durationMinsRaw >= 5 && durationMinsRaw <= 1440
      ? Math.round(durationMinsRaw)
      : 60

  await runAppleScript(
    'on run argv\nset eventTitle to item 1 of argv\nset startOffsetSecs to (item 2 of argv) as integer\nset durationSecs to (item 3 of argv) as integer\nset startDate to (current date) + startOffsetSecs\nset endDate to startDate + durationSecs\ntell application "Calendar"\nset writableCalendars to (every calendar whose writable is true)\nif (count of writableCalendars) is 0 then error "NO_WRITABLE_CALENDAR"\nset targetCal to item 1 of writableCalendars\ntell targetCal\nmake new event with properties {summary:eventTitle, start date:startDate, end date:endDate}\nend tell\nend tell\nend run',
    [cleanTitle, String(startMins * 60), String(durationMins * 60)],
    7000,
    { appName: 'Calendar', autoLaunchApp: 'Calendar' }
  )

  return {
    ok: true,
    app: 'calendar',
    action: 'create_event',
    eventTitle: cleanTitle,
    startOffsetMinutes: startMins,
    durationMinutes: durationMins,
    title: `Scheduled: ${cleanTitle}`,
    subtitle: 'Apple Calendar',
    metrics: `IN ${startMins}M • ${durationMins}M`,
    codePreview: `Event: ${cleanTitle}\nStarts in: ${startMins} minutes\nDuration: ${durationMins} minutes`,
    language: 'text',
    summary: `Scheduled "${cleanTitle}" in Apple Calendar starting in ${startMins} minutes (${durationMins}m duration).`,
  }
}

async function handleBrowserAction(app, action, params = {}) {
  const browserAppName = app === 'safari' ? 'Safari' : 'Google Chrome'
  const normalized = String(action || '').trim().toLowerCase()

  if (normalized === 'open_tab') {
    const parsed = validateHttpsUrl(params?.url)
    const verifiedUrl = parsed.toString()
    await execFileAsync('open', ['-a', browserAppName, verifiedUrl], { timeout: 5000 })
    return {
      ok: true,
      app,
      action: 'open_tab',
      url: verifiedUrl,
      title: `Opened Tab in ${browserAppName}`,
      subtitle: parsed.hostname.replace(/^www\./i, ''),
      metrics: 'HTTPS TAB',
      codePreview: `open -a "${browserAppName}" "${verifiedUrl}"`,
      language: 'bash',
      summary: `Opened ${verifiedUrl} in ${browserAppName}.`,
    }
  }

  if (normalized === 'google_search') {
    const cleanQuery = sanitizeSingleLineText(params?.query || params?.q || '', 240)
    if (!cleanQuery) {
      throw new Error('google_search requires a search query.')
    }
    const targetUrl = `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`
    await execFileAsync('open', ['-a', browserAppName, targetUrl], { timeout: 5000 })
    return {
      ok: true,
      app,
      action: 'google_search',
      query: cleanQuery,
      url: targetUrl,
      title: `Google Search: ${cleanQuery}`,
      subtitle: browserAppName,
      metrics: 'GOOGLE SEARCH',
      codePreview: `open -a "${browserAppName}" "${targetUrl}"`,
      language: 'bash',
      summary: `Searching Google for "${cleanQuery}" in ${browserAppName}.`,
    }
  }

  if (normalized === 'get_active_tab') {
    const processName = app === 'safari' ? 'Safari' : 'Google Chrome'
    if (!(await isAppRunning(processName))) {
      return {
        ok: true,
        app,
        action: 'get_active_tab',
        url: '',
        tabUrl: '',
        tabTitle: '',
        title: `${browserAppName} Not Running`,
        subtitle: browserAppName,
        metrics: 'NOT RUNNING',
        codePreview: `${browserAppName} is not currently running.`,
        language: 'text',
        summary: `${browserAppName} is not currently running right now.`,
      }
    }

    const script =
      app === 'safari'
        ? 'tell application "Safari"\nif (count of windows) is 0 then return "NO_WINDOW"\nreturn (URL of current tab of front window) & linefeed & (name of current tab of front window)\nend tell'
        : 'tell application "Google Chrome"\nif (count of windows) is 0 then return "NO_WINDOW"\nreturn (URL of active tab of front window) & linefeed & (title of active tab of front window)\nend tell'

    const { stdout } = await runAppleScript(script, [], 5000, { appName: browserAppName })
    if (stdout.trim() === 'NO_WINDOW') {
      return {
        ok: true,
        app,
        action: 'get_active_tab',
        url: '',
        tabUrl: '',
        tabTitle: '',
        title: `No Open ${browserAppName} Window`,
        subtitle: browserAppName,
        metrics: 'NO WINDOW',
        codePreview: `${browserAppName} is open, but no windows are active.`,
        language: 'text',
        summary: `${browserAppName} has no open windows right now.`,
      }
    }

    const [tabUrl = '', tabTitle = ''] = stdout.split(/\r?\n/)
    return {
      ok: true,
      app,
      action: 'get_active_tab',
      url: tabUrl.startsWith('http') ? tabUrl : '',
      tabUrl,
      tabTitle,
      title: tabTitle || `Active ${browserAppName} Tab`,
      subtitle: browserAppName,
      metrics: 'ACTIVE TAB',
      codePreview: `Title: ${tabTitle || 'Unknown'}\nURL: ${tabUrl || 'Unavailable'}`,
      language: 'text',
      summary: tabUrl
        ? `Active ${browserAppName} tab is "${tabTitle || tabUrl}" (${tabUrl}).`
        : `No active tab was returned by ${browserAppName}.`,
    }
  }

  throw new Error(`Unsupported ${browserAppName} action "${action}". Allowed: open_tab, google_search, get_active_tab.`)
}

async function handleFinderAction(action, params = {}) {
  const normalized = String(action || 'reveal_workspace').trim().toLowerCase()
  if (normalized !== 'reveal_workspace' && normalized !== 'open_folder') {
    throw new Error(`Unsupported Finder action "${action}". Allowed: reveal_workspace, open_folder.`)
  }

  const rawFolder =
    normalized === 'reveal_workspace'
      ? 'workspace'
      : String(params?.folder || params?.path || 'workspace').trim().toLowerCase()

  const resolvedDir = ALLOWED_FINDER_DIRS[rawFolder]
  if (!resolvedDir) {
    throw new Error(
      `Security blocked: Finder access is restricted to allowlisted directories (${Object.keys(ALLOWED_FINDER_DIRS).join(', ')}).`
    )
  }

  if (rawFolder === 'workspace') {
    await fs.mkdir(resolvedDir, { recursive: true })
  }

  await execFileAsync('open', [resolvedDir], { timeout: 5000 })

  const label = rawFolder.charAt(0).toUpperCase() + rawFolder.slice(1)
  return {
    ok: true,
    app: 'finder',
    action: normalized,
    folder: rawFolder,
    path: resolvedDir,
    title: `Opened ${label} in Finder`,
    subtitle: resolvedDir,
    metrics: 'FINDER OPENED',
    codePreview: `open "${resolvedDir}"`,
    language: 'bash',
    summary: `Revealed ${resolvedDir} in Finder.`,
  }
}

async function handleClipboardAction(action, params = {}) {
  const normalized = String(action || '').trim().toLowerCase()

  if (normalized === 'set_clipboard') {
    const text = typeof params?.text === 'string' ? params.text : ''
    if (!text.trim()) {
      throw new Error('set_clipboard requires non-empty text.')
    }

    await new Promise((resolve, reject) => {
      const child = spawn('pbcopy', [], { stdio: ['pipe', 'ignore', 'pipe'] })
      let stderr = ''
      child.stderr.on('data', (chunk) => {
        stderr += String(chunk)
      })
      child.on('error', reject)
      child.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(stderr.trim() || `pbcopy exited with code ${code}`))
      })
      child.stdin.write(text, 'utf8')
      child.stdin.end()
    })

    return {
      ok: true,
      app: 'clipboard',
      action: 'set_clipboard',
      title: 'Copied to macOS Clipboard',
      subtitle: `${text.length} characters copied via pbcopy`,
      metrics: 'COPIED',
      codePreview: text.slice(0, 1000),
      language: 'text',
      summary: `Copied "${sanitizeSingleLineText(text, 80)}" to your macOS clipboard.`,
    }
  }

  if (normalized === 'get_clipboard') {
    const { stdout } = await execFileAsync('pbpaste', [], { timeout: 4000 })
    const truncated = String(stdout || '').slice(0, 1000)
    return {
      ok: true,
      app: 'clipboard',
      action: 'get_clipboard',
      clipboardText: truncated,
      title: 'macOS Clipboard Contents',
      subtitle: `${truncated.length} chars (capped at 1,000)`,
      metrics: truncated ? 'CLIPBOARD READ' : 'EMPTY',
      codePreview: truncated || '(Clipboard is empty)',
      language: 'text',
      summary: truncated
        ? `Clipboard holds: ${sanitizeSingleLineText(truncated, 140)}`
        : 'Your macOS clipboard is currently empty.',
    }
  }

  throw new Error(`Unsupported Clipboard action "${action}". Allowed: set_clipboard, get_clipboard.`)
}

// [JARVIS-V2-FINAL-DEPLOY]: Hard security guardrails & safe read-only/workspace command execution
const BLOCKED_COMMAND_PATTERNS = [
  { regex: /[;&|`$<>]/, reason: 'Shell operators, command substitution, pipes, and redirections are blocked.' },
  { regex: /\bsudo\b|\bsu\b/i, reason: 'Privilege escalation commands (sudo/su) are strictly blocked.' },
  { regex: /\brm\s+(-[a-zA-Z]*[rf][a-zA-Z]*\s+|\/|~)/i, reason: 'Destructive delete commands (rm -rf) are strictly blocked.' },
  { regex: /\bchmod\s+777\b|\bchown\b|\bmkfs\b|\bdd\b/i, reason: 'Unsafe filesystem permission/disk commands are blocked.' },
  { regex: /\b(?:shutdown|reboot|halt|poweroff)\b/i, reason: 'System shutdown/reboot commands are blocked.' },
  { regex: /\bkillall\s+-9\b/i, reason: 'Forced process killall commands are blocked.' },
  { regex: /\bosascript\s+-e\b/i, reason: 'Raw arbitrary osascript injection is blocked.' },
  { regex: /\b(?:env|printenv)\b|\.env\b/i, reason: 'Environment variable and .env secret exfiltration is blocked.' },
  { regex: /\.\.[/\\]|\/etc\/|\/usr\/|\/System\/|\/Library\//i, reason: 'Paths escaping ~/JARVIS_Workspace or accessing system directories are blocked.' },
]

function tokenizeSimpleCommand(cmd = '') {
  return String(cmd || '').trim().split(/\s+/).filter(Boolean)
}

function buildSecurityBlockedResult(command, reason) {
  return {
    ok: false,
    blocked: true,
    securityLimited: true,
    tool: 'run_safe_command',
    command: sanitizeSingleLineText(command, 140),
    exitCode: 126,
    stdout: '',
    stderr: reason,
    title: 'Security Policy: Command Blocked',
    subtitle: 'JARVIS Zero-Trust Execution Guardrail',
    metrics: 'SECURITY LIMIT',
    codePreview: `$ ${sanitizeSingleLineText(command, 140)}\n[BLOCKED] ${reason}`,
    language: 'bash',
    summary: `Security limit triggered: ${reason}`,
  }
}

export async function runSafeCommand({ command = '' } = {}) {
  const cleaned = sanitizeSingleLineText(command, 180)
  if (!cleaned) {
    return buildSecurityBlockedResult('', 'No command provided.')
  }

  for (const rule of BLOCKED_COMMAND_PATTERNS) {
    if (rule.regex.test(cleaned)) {
      return buildSecurityBlockedResult(cleaned, rule.reason)
    }
  }

  const tokens = tokenizeSimpleCommand(cleaned)
  const bin = (tokens[0] || '').toLowerCase()
  const rest = tokens.slice(1)
  const lowerJoined = tokens.join(' ').toLowerCase()

  let execSpec = null
  await fs.mkdir(WORKSPACE_ROOT, { recursive: true })

  // Read-only host telemetry checks
  if (lowerJoined === 'pmset -g batt') {
    execSpec = { bin: 'pmset', args: ['-g', 'batt'], cwd: WORKSPACE_ROOT, scope: 'macOS Power Telemetry' }
  } else if (lowerJoined === 'sw_vers') {
    execSpec = { bin: 'sw_vers', args: [], cwd: WORKSPACE_ROOT, scope: 'macOS Version Info' }
  } else if (lowerJoined === 'df -h') {
    execSpec = { bin: 'df', args: ['-h'], cwd: WORKSPACE_ROOT, scope: 'Disk Usage' }
  } else if (lowerJoined === 'uptime') {
    execSpec = { bin: 'uptime', args: [], cwd: WORKSPACE_ROOT, scope: 'System Uptime' }
  } else if (lowerJoined === 'whoami') {
    execSpec = { bin: 'whoami', args: [], cwd: WORKSPACE_ROOT, scope: 'Active User' }
  } else if (lowerJoined === 'pwd') {
    execSpec = { bin: 'pwd', args: [], cwd: WORKSPACE_ROOT, scope: '~/JARVIS_Workspace' }
  } else if (lowerJoined === 'node -v' || lowerJoined === 'node --version') {
    execSpec = { bin: 'node', args: ['-v'], cwd: WORKSPACE_ROOT, scope: 'Node.js Runtime' }
  } else if (lowerJoined === 'npm -v' || lowerJoined === 'npm --version') {
    execSpec = { bin: 'npm', args: ['-v'], cwd: WORKSPACE_ROOT, scope: 'npm CLI' }
  } else if (lowerJoined === 'python3 --version' || lowerJoined === 'python --version') {
    execSpec = { bin: 'python3', args: ['--version'], cwd: WORKSPACE_ROOT, scope: 'Python Runtime' }
  } else if (bin === 'ls' && rest.every((a) => /^-[a-zA-Z]+$/.test(a))) {
    execSpec = { bin: 'ls', args: rest.length > 0 ? rest : ['-la'], cwd: WORKSPACE_ROOT, scope: '~/JARVIS_Workspace' }
  } else if (bin === 'git' && (rest[0] === 'status' || rest[0] === 'log')) {
    const safeGitArgs = rest.slice(0, 4).filter((a) => /^[a-zA-Z0-9._=-]+$/.test(a))
    execSpec = { bin: 'git', args: safeGitArgs, cwd: WORKSPACE_ROOT, scope: '~/JARVIS_Workspace Git' }
  } else if (lowerJoined === 'npm run build' || lowerJoined === 'npm test') {
    const hasPkg = await pathExists(path.join(WORKSPACE_ROOT, 'package.json'))
    if (!hasPkg) {
      return {
        ok: true,
        tool: 'run_safe_command',
        command: lowerJoined,
        exitCode: 0,
        stdout: '',
        stderr: '',
        title: `Workspace Command: ${lowerJoined}`,
        subtitle: WORKSPACE_ROOT,
        metrics: 'NO PACKAGE.JSON',
        codePreview: `$ (cd ~/JARVIS_Workspace && ${lowerJoined})\nNo package.json found in ~/JARVIS_Workspace yet.`,
        language: 'bash',
        summary: 'No package.json found in ~/JARVIS_Workspace yet.',
      }
    }
    execSpec = { bin: 'npm', args: rest, cwd: WORKSPACE_ROOT, scope: '~/JARVIS_Workspace npm' }
  }

  if (!execSpec) {
    return buildSecurityBlockedResult(
      cleaned,
      'Only safe workspace checks (git status/log, npm run build/test, ls, pwd, node -v, python3 --version) and read-only host telemetry (pmset -g batt, sw_vers, df -h, uptime, whoami) are allowed.'
    )
  }

  let stdout = ''
  let stderr = ''
  let exitCode = 0
  try {
    const out = await execFileAsync(execSpec.bin, execSpec.args, { cwd: execSpec.cwd, timeout: 10000 })
    stdout = String(out.stdout || '').trim()
    stderr = String(out.stderr || '').trim()
  } catch (err) {
    exitCode = typeof err?.code === 'number' ? err.code : 1
    stdout = String(err?.stdout || '').trim()
    stderr = String(err?.stderr || err?.message || '').trim()
  }

  const combined = [
    `$ ${execSpec.bin} ${execSpec.args.join(' ')}`.trim(),
    stdout || null,
    stderr ? `[stderr] ${stderr}` : null,
    !stdout && !stderr ? '(no output)' : null,
  ]
    .filter(Boolean)
    .join('\n')

  return {
    ok: exitCode === 0,
    tool: 'run_safe_command',
    command: cleaned,
    exitCode,
    stdout,
    stderr,
    title: `Command: ${cleaned}`,
    subtitle: execSpec.scope,
    metrics: exitCode === 0 ? 'EXIT 0' : `EXIT ${exitCode}`,
    codePreview: combined.slice(0, 3000),
    language: 'bash',
    summary: stdout
      ? stdout.split('\n').slice(0, 3).join(' | ').slice(0, 220)
      : exitCode === 0
      ? `Executed "${cleaned}" cleanly.`
      : `Command "${cleaned}" exited with status ${exitCode}.`,
  }
}

async function handleTerminalAction(action, params = {}) {
  const normalized = String(action || 'run_workspace_check').trim().toLowerCase()
  if (normalized === 'run_safe_command') {
    return runSafeCommand({ command: params?.command || '' })
  }
  if (normalized !== 'run_workspace_check') {
    throw new Error(`Unsupported Terminal action "${action}". Allowed: run_workspace_check, run_safe_command.`)
  }

  const requested = sanitizeSingleLineText(params?.command || 'ls -la', 100).toLowerCase()
  const spec = ALLOWED_WORKSPACE_COMMANDS[requested]
  if (!spec) {
    throw new Error(
      `Security blocked: Terminal command "${params?.command || ''}" is not allowlisted inside ~/JARVIS_Workspace. Permitted checks: git status, npm run build, ls -la, node -v.`
    )
  }

  await fs.mkdir(WORKSPACE_ROOT, { recursive: true })

  // [JARVIS-V2-MULTIAPP]: Pre-check .git for git status (initialize safely if absent) & package.json for npm run build
  if (spec.bin === 'git' && spec.args[0] === 'status') {
    const hasGit = await pathExists(path.join(WORKSPACE_ROOT, '.git'))
    if (!hasGit) {
      await execFileAsync('git', ['init'], { cwd: WORKSPACE_ROOT, timeout: 10000 })
      return {
        ok: true,
        app: 'terminal',
        action: 'run_workspace_check',
        command: spec.display,
        exitCode: 0,
        stdout: 'Initialized empty Git repository in ~/JARVIS_Workspace/.git/',
        stderr: '',
        title: `Workspace Check: ${spec.display}`,
        subtitle: WORKSPACE_ROOT,
        metrics: 'GIT INIT',
        codePreview:
          '$ (cd ~/JARVIS_Workspace && git init)\nWorkspace initialized as a new Git repository — working tree clean.',
        language: 'bash',
        summary: 'Workspace initialized as a new Git repository — working tree clean.',
      }
    }
  }

  if (spec.bin === 'npm' && spec.args[0] === 'run' && spec.args[1] === 'build') {
    const hasPackageJson = await pathExists(path.join(WORKSPACE_ROOT, 'package.json'))
    if (!hasPackageJson) {
      return {
        ok: true,
        app: 'terminal',
        action: 'run_workspace_check',
        command: spec.display,
        exitCode: 0,
        stdout: '',
        stderr: '',
        title: `Workspace Check: ${spec.display}`,
        subtitle: WORKSPACE_ROOT,
        metrics: 'NO PACKAGE.JSON',
        codePreview:
          '$ (cd ~/JARVIS_Workspace && npm run build)\nNo package.json found in ~/JARVIS_Workspace yet.',
        language: 'bash',
        summary: 'No package.json found in ~/JARVIS_Workspace yet.',
      }
    }
  }

  let stdout = ''
  let stderr = ''
  let exitCode = 0
  try {
    const output = await execFileAsync(spec.bin, spec.args, {
      cwd: WORKSPACE_ROOT,
      timeout: 10000,
    })
    stdout = String(output.stdout || '').trim()
    stderr = String(output.stderr || '').trim()
  } catch (err) {
    exitCode = typeof err?.code === 'number' ? err.code : 1
    stdout = String(err?.stdout || '').trim()
    stderr = String(err?.stderr || err?.message || '').trim()
  }

  const combinedOutput = [
    `$ (cd ~/JARVIS_Workspace && ${spec.display})`,
    stdout ? stdout : null,
    stderr ? `[stderr] ${stderr}` : null,
    !stdout && !stderr ? '(no output)' : null,
  ]
    .filter(Boolean)
    .join('\n')

  return {
    ok: exitCode === 0,
    app: 'terminal',
    action: 'run_workspace_check',
    command: spec.display,
    exitCode,
    stdout,
    stderr,
    title: `Workspace Check: ${spec.display}`,
    subtitle: WORKSPACE_ROOT,
    metrics: exitCode === 0 ? 'EXIT 0' : `EXIT ${exitCode}`,
    codePreview: combinedOutput.slice(0, 3000),
    language: 'bash',
    summary:
      exitCode === 0
        ? `Ran "${spec.display}" inside JARVIS_Workspace.`
        : `Command "${spec.display}" exited with status ${exitCode}.`,
  }
}

// [JARVIS-V2-MULTIAPP]: Unified inside-app dispatcher with strict per-app allowlists
export async function runAppAction({ app, action, params = {} } = {}) {
  const normalizedApp = String(app || '').trim().toLowerCase()

  switch (normalizedApp) {
    case 'spotify':
      return handleSpotifyAction(action, params)
    case 'notes':
      return handleNotesAction(action, params)
    case 'reminders':
      return handleRemindersAction(action, params)
    case 'calendar':
      return handleCalendarAction(action, params)
    case 'chrome':
    case 'safari':
      return handleBrowserAction(normalizedApp, action, params)
    case 'finder':
      return handleFinderAction(action, params)
    case 'clipboard':
      return handleClipboardAction(action, params)
    case 'terminal':
      return handleTerminalAction(action, params)
    default:
      throw new Error(
        `App "${app || ''}" is not allowlisted for inside-app actions. Supported: spotify, notes, reminders, calendar, chrome, safari, finder, clipboard, terminal.`
      )
  }
}

// 2. control_mac_system({ action, value }) — strictly allowlisted osascript commands using safe argv where user text appears
export async function controlMacSystem({ action, value } = {}) {
  const normalizedAction = String(action || '').trim().toLowerCase()

  switch (normalizedAction) {
    case 'set_volume': {
      const parsed = Number(value)
      if (!Number.isFinite(parsed)) {
        throw new Error('set_volume requires a numeric value between 0 and 100.')
      }
      const vol = Math.max(0, Math.min(100, Math.round(parsed)))
      await runAppleScript(`set volume output volume ${vol} without output muted`, [], 4000, {
        appName: 'System Events',
      })
      return {
        ok: true,
        tool: 'control_mac_system',
        action: 'set_volume',
        value: vol,
        title: `Volume Set to ${vol}%`,
        metrics: `${vol}% Output`,
        commandPreview: `osascript -e "set volume output volume ${vol} without output muted"`,
        summary: `System volume set to ${vol} percent.`,
      }
    }

    case 'mute': {
      const shouldUnmute =
        value === false || String(value).toLowerCase() === 'false' || String(value).toLowerCase() === 'off'
      const script = shouldUnmute ? 'set volume without output muted' : 'set volume with output muted'
      await runAppleScript(script, [], 4000, { appName: 'System Events' })
      return {
        ok: true,
        tool: 'control_mac_system',
        action: shouldUnmute ? 'unmute' : 'mute',
        value: !shouldUnmute,
        title: shouldUnmute ? 'System Audio Unmuted' : 'System Audio Muted',
        metrics: shouldUnmute ? 'UNMUTED' : 'MUTED',
        commandPreview: `osascript -e "${script}"`,
        summary: shouldUnmute ? 'System audio has been unmuted.' : 'System audio has been muted.',
      }
    }

    case 'unmute': {
      const script = 'set volume without output muted'
      await runAppleScript(script, [], 4000, { appName: 'System Events' })
      return {
        ok: true,
        tool: 'control_mac_system',
        action: 'unmute',
        value: false,
        title: 'System Audio Unmuted',
        metrics: 'UNMUTED',
        commandPreview: `osascript -e "${script}"`,
        summary: 'System audio has been unmuted.',
      }
    }

    case 'open_app': {
      const resolved = await resolveInstalledMacApp(value)
      if (!resolved) {
        throw new Error(`Application "${sanitizeSingleLineText(value || '', 64)}" is not installed on this Mac.`)
      }
      await execFileAsync('open', ['-a', resolved.bundleName], { timeout: 5000 })
      return {
        ok: true,
        tool: 'control_mac_system',
        action: 'open_app',
        value: resolved.bundleName,
        title: `Launched ${resolved.bundleName}`,
        subtitle: resolved.appPath,
        metrics: 'APP ACTIVE',
        commandPreview: `open -a "${resolved.bundleName}"`,
        summary: `Opening ${resolved.bundleName}.`,
      }
    }

    case 'quit_app': {
      const resolved = await resolveInstalledMacApp(value)
      if (!resolved) {
        throw new Error(`Application "${sanitizeSingleLineText(value || '', 64)}" is not installed on this Mac.`)
      }
      await runAppleScript(
        'on run argv\ntell application (item 1 of argv) to quit\nend run',
        [resolved.bundleName],
        5000,
        { appName: resolved.bundleName }
      )
      return {
        ok: true,
        tool: 'control_mac_system',
        action: 'quit_app',
        value: resolved.bundleName,
        title: `Closed ${resolved.bundleName}`,
        subtitle: resolved.appPath,
        metrics: 'APP CLOSED',
        commandPreview: `osascript -e 'tell application "${resolved.bundleName}" to quit'`,
        summary: `Closing ${resolved.bundleName}.`,
      }
    }

    case 'notify': {
      const cleanMessage = sanitizeSingleLineText(value || 'JARVIS alert', 180)
      if (!cleanMessage) {
        throw new Error('notify requires a notification message.')
      }
      await runAppleScript(
        'on run argv\ndisplay notification (item 1 of argv) with title "JARVIS"\nend run',
        [cleanMessage],
        4000,
        { appName: 'Notification Center' }
      )
      return {
        ok: true,
        tool: 'control_mac_system',
        action: 'notify',
        value: cleanMessage,
        title: 'macOS Notification Sent',
        metrics: 'DELIVERED',
        commandPreview: `display notification "${cleanMessage}" with title "JARVIS"`,
        summary: `Sent notification: ${cleanMessage}`,
      }
    }

    case 'create_reminder': {
      const res = await handleRemindersAction('create_reminder', { title: value })
      return {
        ...res,
        tool: 'control_mac_system',
      }
    }

    case 'play_spotify': {
      const cleanQuery = sanitizeSingleLineText(value || '', 140)
        .replace(/\b(?:song|track)\s*$/i, '')
        .trim()
      const lowerQuery = cleanQuery.toLowerCase()

      if (
        GENERIC_SPOTIFY_PHRASES.has(lowerQuery) ||
        GENERIC_SPOTIFY_PHRASES.has(String(value || '').trim().toLowerCase())
      ) {
        const res = await handleSpotifyAction('play')
        return { ...res, tool: 'control_mac_system', action: 'play_spotify' }
      }

      const trackMatch = await resolveSpotifyTrack(cleanQuery)
      if (trackMatch?.uri) {
        const res = await handleSpotifyAction('play_track_uri', { uri: trackMatch.uri })
        return {
          ...res,
          tool: 'control_mac_system',
          action: 'play_spotify',
          url: trackMatch.url,
          title: `Playing ${trackMatch.title || cleanQuery}`,
          summary: `Playing "${trackMatch.title || cleanQuery}" on Spotify.`,
        }
      }

      const res = await handleSpotifyAction('search_and_open', { query: cleanQuery })
      return { ...res, tool: 'control_mac_system', action: 'play_spotify' }
    }

    case 'pause_spotify': {
      const res = await handleSpotifyAction('pause')
      return { ...res, tool: 'control_mac_system', action: 'pause_spotify' }
    }

    case 'next_track': {
      const res = await handleSpotifyAction('next')
      return { ...res, tool: 'control_mac_system', action: 'next_track' }
    }

    case 'previous_track': {
      const res = await handleSpotifyAction('previous')
      return { ...res, tool: 'control_mac_system', action: 'previous_track' }
    }

    default:
      throw new Error(
        `Action "${normalizedAction}" is not allowed. Supported actions: set_volume, mute, unmute, open_app, notify, create_reminder, play_spotify, pause_spotify, next_track, previous_track.`
      )
  }
}

// 3. open_web_url({ url }) — strictly validates https:// URLs before invoking open
export async function openWebUrl({ url } = {}) {
  const parsed = validateHttpsUrl(url)
  const verifiedUrl = parsed.toString()
  await execFileAsync('open', [verifiedUrl], { timeout: 5000 })

  const hostname = parsed.hostname.replace(/^www\./i, '')
  return {
    ok: true,
    tool: 'open_web_url',
    url: verifiedUrl,
    hostname,
    title: `Opened ${hostname}`,
    metrics: 'HTTPS VERIFIED',
    commandPreview: `open "${verifiedUrl}"`,
    summary: `Opened ${verifiedUrl} in your default browser.`,
  }
}

function formatUptime(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  const days = Math.floor(s / 86400)
  const hours = Math.floor((s % 86400) / 3600)
  const mins = Math.floor((s % 3600) / 60)
  return [days ? `${days}d` : null, `${hours}h`, `${mins}m`].filter(Boolean).join(' ')
}

// 4. get_system_telemetry() — host CPU, load average, memory, uptime & sandboxed workspace path
export async function getSystemTelemetry() {
  const cpus = os.cpus() || []
  const cpuCores = cpus.length
  const cpuModel = cpus[0]?.model ? cpus[0].model.trim() : 'Apple Silicon / Host CPU'
  const loadAverage = os.loadavg().map((n) => Number(n.toFixed(2)))
  const totalBytes = os.totalmem()
  const freeBytes = os.freemem()
  const totalMemoryGb = Number((totalBytes / 1024 ** 3).toFixed(2))
  const freeMemoryGb = Number((freeBytes / 1024 ** 3).toFixed(2))
  const usedMemoryPercent = totalBytes > 0 ? Math.round(((totalBytes - freeBytes) / totalBytes) * 100) : 0
  const uptimeSeconds = Math.round(os.uptime())
  const uptimeFormatted = formatUptime(uptimeSeconds)

  await fs.mkdir(WORKSPACE_ROOT, { recursive: true }).catch(() => {})

  const telemetryBlock = [
    `Host: ${os.hostname()} (${os.platform()} / ${os.arch()})`,
    `CPU: ${cpuModel} (${cpuCores} cores)`,
    `Load Avg (1m/5m/15m): ${loadAverage.join(' / ')}`,
    `RAM: ${freeMemoryGb} GB free of ${totalMemoryGb} GB (${usedMemoryPercent}% used)`,
    `Uptime: ${uptimeFormatted}`,
    `Workspace: ${WORKSPACE_ROOT}`,
  ].join('\n')

  return {
    ok: true,
    tool: 'get_system_telemetry',
    cpuCores,
    cpuModel,
    loadAverage,
    freeMemoryGb,
    totalMemoryGb,
    usedMemoryPercent,
    uptimeSeconds,
    uptimeFormatted,
    workspacePath: WORKSPACE_ROOT,
    platform: os.platform(),
    arch: os.arch(),
    telemetryBlock,
    summary: `System nominal: ${cpuCores} CPU cores at ${loadAverage[0]} load, ${freeMemoryGb} GB of ${totalMemoryGb} GB RAM free, uptime ${uptimeFormatted}.`,
  }
}

// [JARVIS-V2-AGENT]: Shared tool schema specs converted cleanly for Gemini functionDeclarations & Ollama OpenAI tools
// [JARVIS-V2-MULTIAPP]: Added run_app_action tool schema covering inside-app automation across 9 macOS targets
export const DEVICE_TOOL_DEFINITIONS = [
  {
    name: 'run_app_action',
    description:
      'Perform concrete inside-app actions across allowlisted macOS apps: spotify (play, pause, toggle, next, previous, play_track_uri, search_and_open), notes (create_note, list_recent_notes), reminders (create_reminder), calendar (create_event), chrome/safari (open_tab, google_search, get_active_tab), finder (reveal_workspace, open_folder), clipboard (set_clipboard, get_clipboard), terminal (run_workspace_check).',
    parameters: {
      type: 'object',
      properties: {
        app: {
          type: 'string',
          enum: ['spotify', 'notes', 'reminders', 'calendar', 'chrome', 'safari', 'finder', 'clipboard', 'terminal'],
          description: 'Allowlisted macOS app or system target.',
        },
        action: {
          type: 'string',
          description:
            'App action: spotify(play|pause|toggle|next|previous|play_track_uri|search_and_open), notes(create_note|list_recent_notes), reminders(create_reminder), calendar(create_event), chrome/safari(open_tab|google_search|get_active_tab), finder(reveal_workspace|open_folder), clipboard(set_clipboard|get_clipboard), terminal(run_workspace_check).',
        },
        params: {
          type: 'object',
          description: 'Structured parameters for the selected app action.',
          properties: {
            query: { type: 'string', description: 'Song/artist search or Google search query.' },
            uri: { type: 'string', description: 'Spotify URI (spotify:track:... or spotify:playlist:...).' },
            title: { type: 'string', description: 'Title for Apple Note, Reminder, or Calendar event.' },
            body: { type: 'string', description: 'Body content for Apple Note.' },
            dueMinutesFromNow: { type: 'number', description: 'Reminder due offset in minutes from now.' },
            startOffsetMinutes: { type: 'number', description: 'Calendar event start offset in minutes.' },
            durationMinutes: { type: 'number', description: 'Calendar event duration in minutes.' },
            url: { type: 'string', description: 'Validated https:// URL for chrome/safari open_tab.' },
            folder: { type: 'string', description: 'Finder folder: workspace, downloads, desktop, or documents.' },
            text: { type: 'string', description: 'Text to copy via clipboard set_clipboard.' },
            command: { type: 'string', description: 'Allowlisted terminal workspace check: git status, npm run build, ls -la, node -v.' },
          },
        },
      },
      required: ['app', 'action'],
    },
  },
  {
    name: 'write_code_file',
    description:
      'Create or update a code/text file strictly inside ~/JARVIS_Workspace and optionally open it in VS Code.',
    parameters: {
      type: 'object',
      properties: {
        filename: {
          type: 'string',
          description: 'Relative filename or nested subpath inside ~/JARVIS_Workspace (no .. traversal).',
        },
        language: {
          type: 'string',
          description: 'Programming language (e.g., python, javascript, html, css, bash).',
        },
        content: {
          type: 'string',
          description: 'Complete source code or text content to write to the file.',
        },
        openInEditor: {
          type: 'boolean',
          description: 'Whether to open the written file in VS Code after saving.',
        },
      },
      required: ['filename', 'content'],
    },
  },
  {
    name: 'control_mac_system',
    description:
      'Execute a verified macOS system action: set_volume (0-100), mute, unmute, open_app (any installed macOS .app like VLC, WhatsApp, Chrome, VS Code, Spotify, Calculator), quit_app (gracefully quit any installed app), notify, create_reminder, play_spotify, pause_spotify, next_track, or previous_track.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'set_volume',
            'mute',
            'unmute',
            'open_app',
            'quit_app',
            'notify',
            'create_reminder',
            'play_spotify',
            'pause_spotify',
            'next_track',
            'previous_track',
          ],
          description: 'Allowlisted macOS action name.',
        },
        value: {
          type: 'string',
          description: 'Action value: 0-100 for set_volume, app name for open_app/quit_app, song/artist for play_spotify, text for notify/create_reminder.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'run_safe_command',
    description:
      'Run safe read-only host telemetry (pmset -g batt, sw_vers, df -h, uptime, whoami, node -v, python3 --version) or workspace dev checks inside ~/JARVIS_Workspace (git status, git log, npm run build, npm test, ls, pwd). Blocks sudo, rm -rf, chmod 777, env/.env, and shell injection.',
    parameters: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Safe workspace or read-only host command string (no shell chaining).',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'open_web_url',
    description: 'Validate and open an https:// URL in the default browser.',
    parameters: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Valid https:// URL to open.',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'get_system_telemetry',
    description: 'Read host CPU cores, load average, free/total RAM, uptime, and ~/JARVIS_Workspace path.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
]

export async function executeDeviceTool(name, args = {}) {
  switch (name) {
    case 'run_app_action':
      return runAppAction(args)
    case 'write_code_file':
      return writeCodeFile(args)
    case 'control_mac_system':
      return controlMacSystem(args)
    case 'run_safe_command':
      return runSafeCommand(args)
    case 'open_web_url':
      return openWebUrl(args)
    case 'get_system_telemetry':
      return getSystemTelemetry()
    default:
      throw new Error(`Unknown device tool: ${name}`)
  }
}

// [JARVIS-V2-AGENT]: Shared card builder for ZERO-API LOCAL, OLLAMA LOCAL, and GEMINI AGENT execution modes
// [JARVIS-V2-MULTIAPP]: Supports run_app_action cards cleanly alongside write_code_file, control_mac_system, open_web_url, and telemetry
export function buildDeviceActionCard({
  toolName,
  result,
  executionMode = 'ZERO-API LOCAL',
  index = 0,
}) {
  const id = `card-action-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`

  if (toolName === 'run_app_action') {
    return {
      id,
      category: 'device_action',
      tag: 'HOST ACTION',
      size: 'full',
      executionMode,
      toolName,
      app: result.app || '',
      action: result.action || '',
      title: result.title || `${result.app}: ${result.action}`,
      subtitle: result.subtitle || `macOS ${result.app} Action`,
      text: result.summary || 'Inside-app action executed.',
      metrics: result.metrics || 'EXECUTED',
      codePreview: result.codePreview || '',
      language: result.language || 'text',
      url: result.url || '',
      imageUrl: null,
      rating: null,
      releaseYear: null,
      backdropUrl: null,
    }
  }

  if (toolName === 'write_code_file') {
    return {
      id,
      category: 'device_action',
      tag: 'HOST ACTION',
      size: 'full',
      executionMode,
      toolName,
      title: `Created ${result.filename}`,
      subtitle: `${result.language || 'code'} • ${result.fullPath}`,
      text: result.summary,
      metrics: `${result.linesCount} lines • ${result.bytesWritten} B`,
      codePreview: result.codeContent,
      language: result.language,
      filename: result.filename,
      fullPath: result.fullPath,
      url: '',
      imageUrl: null,
      rating: null,
      releaseYear: null,
      backdropUrl: null,
    }
  }

  if (toolName === 'control_mac_system') {
    return {
      id,
      category: 'device_action',
      tag: 'HOST ACTION',
      size: 'full',
      executionMode,
      toolName,
      title: result.title || `macOS Action: ${result.action}`,
      subtitle: result.subtitle || 'macOS osascript Bridge',
      text: result.summary,
      metrics: result.metrics || 'EXECUTED',
      codePreview: result.commandPreview || result.codePreview || '',
      language: result.language || 'applescript',
      url: result.url || '',
      imageUrl: null,
      rating: null,
      releaseYear: null,
      backdropUrl: null,
    }
  }

  if (toolName === 'open_web_url') {
    return {
      id,
      category: 'device_action',
      tag: 'HOST ACTION',
      size: 'full',
      executionMode,
      toolName,
      title: result.title || `Opened ${result.hostname || 'HTTPS URL'}`,
      subtitle: 'Validated HTTPS Launcher',
      text: result.summary,
      metrics: result.metrics || 'HTTPS VERIFIED',
      codePreview: result.commandPreview || '',
      language: 'bash',
      url: result.url || '',
      imageUrl: null,
      rating: null,
      releaseYear: null,
      backdropUrl: null,
    }
  }

  if (toolName === 'run_safe_command') {
    return {
      id,
      category: 'device_action',
      tag: result.blocked ? 'SECURITY GUARDRAIL' : 'HOST COMMAND',
      size: 'full',
      executionMode,
      toolName,
      title: result.title || `Command: ${result.command || ''}`,
      subtitle: result.subtitle || 'Sandboxed Execution Guardrail',
      text: result.summary || '',
      metrics: result.metrics || (result.blocked ? 'SECURITY LIMIT' : 'EXIT 0'),
      codePreview: result.codePreview || '',
      language: 'bash',
      url: '',
      imageUrl: null,
      rating: null,
      releaseYear: null,
      backdropUrl: null,
    }
  }

  return {
    id,
    category: 'device_action',
    tag: 'HOST ACTION',
    size: 'full',
    executionMode,
    toolName: 'get_system_telemetry',
    title: 'Host System Telemetry',
    subtitle: `${result.cpuModel || 'CPU'} • ${result.workspacePath}`,
    text: result.summary,
    metrics: `${result.cpuCores} Cores • ${result.usedMemoryPercent}% RAM`,
    codePreview: result.telemetryBlock || '',
    language: 'text',
    url: '',
    imageUrl: null,
    rating: null,
    releaseYear: null,
    backdropUrl: null,
  }
}
