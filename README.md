# J.A.R.V.I.S. Spatial AI — v2.0.0 (`Mark II`)

An Arc-Reactor 3D Spatial AI Cockpit built with **React 19, Vite, Tailwind CSS v4, Three.js, Express, Google Gemini, Edge Neural TTS (`hi-IN-MadhurNeural`), and Supabase**.

---

## Core Architecture (v2.0.0)

### 1. Three-Tier Execution Router
Every user command passes through an intelligent 3-tier pipeline before consuming cloud quota:

| Tier | Badge | Execution Path |
| :--- | :--- | :--- |
| **Tier 1: Zero-API Local** | `LOCAL 0ms` | Instant deterministic execution in `server/services/localIntentRouter.js` & `clientActionService.js` (0 Gemini calls). |
| **Tier 2: Local Ollama / Single-Pass Tools** | `LOCAL` / `GEMINI` | Optional local Ollama tool calling (`USE_LOCAL_OLLAMA=true`) or single-pass Gemini Function Calling (`deviceAgentService.js`). |
| **Tier 3: Streaming Intelligence** | `GEMINI` / `MEMORY` | Server-side web search (Tavily / DuckDuckGo + Wikipedia), Open-Meteo live weather, TMDB/Openverse media enrichment, and real-time SSE token streaming. |

### 2. Spatial Holo-Cockpit & Upgraded Typography
- **Fonts (`jarvis/index.html`, `jarvis/src/index.css`)**:
  - **Display**: `Space Grotesk` (HUD titles, card headlines, section headers)
  - **Prose**: `Plus Jakarta Sans` (conversational paragraphs, lists, tables)
  - **Code / Telemetry**: `JetBrains Mono` (code blocks, execution badges, telemetry pills)
- **Rich Chat & Card Markdown (`RichMessageRenderer.jsx`)**:
  - Styled headings, highlighted key phrases, inline code pills, blockquotes, responsive tables, glowing bullet/numbered lists, and syntax-highlighted fenced code blocks with one-click copy.
- **Draggable 3D Holographic Card Deck (`SpatialCardDeck.jsx`)**:
  - Four perimeter translucent cards with live viewport clamping, corner slot swapping (`⇄`), `Recenter` button, and Full Photo + Article + Live Search Reader modal (`HoloPanel.jsx`).

### 3. Neural Voice (`hi-IN-MadhurNeural`) & English Default HUD
- **Voice Output**: Authoritative Hindi male voice (`hi-IN-MadhurNeural`, `rate: '+2%'`, `pitch: '-4Hz'`) via `/api/tts` with an instant **VOICE: HI / EN** toggle.
- **On-Screen Display**: Structured English text by default with a **TEXT: EN / HI** toggle inside the drawer.
- **Edge-Case Voice Hardening (`voiceEngine.js`)**: Auto-silence turn-taking, 300ms post-speech cooldown + queue buffer, `>70%` word-overlap echo cancellation, filler/noise confidence filtering, and graceful fallback when browser speech recognition is unsupported.

### 4. Three-Tier Persistent Memory & Secret Guard (`memoryService.js`)
- **Tier 1 (Session Window)**: Last 8 messages verbatim + rolling 4-bullet `sessionSummary`.
- **Tier 2 (User Profile)**: Explicit triggers (`"remember that..."`, `"yaad rakhna..."`, `"forget..."`, `"bhool jao..."`), lightweight automatic extraction, and the inspectable **HISTORY | MEMORY** drawer tab (`+ Add Fact`, delete `×`, `Clear All`).
- **Tier 3 (Active Artifact)**: Tracks `lastGeneratedArtifact` for follow-up requests (`"save that"`, `"edit that"`).
- **Secret Sanitizer**: Redacts/blocks API keys (`sk-...`, `AIza...`, `eyJ...`, `Bearer ...`, `password=`, `api_key=`) before persistence.

### 5. Dynamic macOS App Discovery & Security Guardrails (`deviceAgentService.js`)
- **Dynamic `.app` Resolution (`resolveInstalledMacApp`)**: Resolves any installed macOS bundle (e.g., **VLC**, WhatsApp, Chrome, VS Code, Spotify, Calculator, System Settings) via `mdfind` + `/Applications` fallback cache (5-minute TTL) and supports English & Hindi/Hinglish wake-word commands (`"Hey Jarvis open VLC"`, `"VLC kholo"`, `"VLC band karo"`).
- **Zero-Trust Security Limits**:
  - Blocks sensitive utilities (`Disk Utility`, `Erase Assistant`, `Migration Assistant`, `Keychain Access`).
  - Launches bundles with `execFile('open', ['-a', bundleName])` and zero shell interpolation.
  - All file creation (`write_code_file`) is strictly confined inside `~/JARVIS_Workspace`.
  - `run_safe_command` blocks `sudo`, `rm -rf`, `chmod 777`, shell chaining (`;`, `&&`, `|`, `` ` ``, `$(`), `.env`/`env` reads, and displays a clear `SECURITY LIMIT` guardrail card when triggered.

### 6. Universal Cross-Device Actions & Installable PWA
- **Capability Detection (`/api/health` -> `macHost`)**: When accessed from Windows, iOS, Android, or Vercel without a local Mac host daemon, `clientActionService.js` switches seamlessly to **Universal Browser Mode** (Spotify Web, YouTube, Google Search/Maps, Gmail, WhatsApp Web, `.ics` calendar downloads, client battery/network telemetry, and Web Share).
- **Installable PWA (`jarvis/public/manifest.json`, `jarvis/public/sw.js`)**: Standalone installation support with offline shell caching (bypassing `/api/*`).

---

## Local Development

### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env   # Add GEMINI_API_KEY (+ optional SUPABASE_*, TMDB_API_KEY, TAVILY_API_KEY)
npm install
npm run dev            # Starts Express API on http://localhost:5001
```

### 2. Frontend (`jarvis/`)
```bash
cd jarvis
cp .env.example .env   # Configure VITE_API_URL=http://localhost:5001 and Supabase keys
npm install
npm run dev            # Starts Vite app on http://localhost:5173
```

---

## Deploying Frontend to Vercel

1. Ensure root `vercel.json` and `jarvis/.env.example` are configured cleanly.
2. Push your branch/tag to GitHub and import the repository in **Vercel**:
   - **Framework Preset**: Vite (handled automatically via root `vercel.json`: `installCommand`, `buildCommand`, `outputDirectory: "jarvis/dist"`, and SPA rewrite `/((?!api/).*) -> /index.html`).
3. Set Environment Variables in Vercel Project Settings:
   - `VITE_API_URL`: URL of your deployed Express backend (or leave unset if proxying `/api/*` on the same domain).
   - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`.
4. Deploy backend (`server/`) separately on Render / Railway / Fly.io with `CLIENT_URL` set to your Vercel domain (supports comma-separated origins).
