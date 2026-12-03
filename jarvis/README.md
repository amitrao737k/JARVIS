# JARVIS Frontend

Personal AI Assistant web client built with React 19, Vite, Tailwind CSS v4, and Three.js.

## Core Features
- **Conversational AI**: Real-time integration with Google Gemini via secured backend proxy with multi-turn memory.
- **Three.js Particle Flock**: 3D interactive particle flock with 6 synchronized mood states (`idle`, `listening`, `thinking`, `speaking`, `happy`, `alert`).
- **Script-Aware Neural Voice**: Web Speech API integration with native Devanagari Hindi pronunciation and authentic Indian English/Hinglish neural male voices.
- **Dynamic Bento Telemetry HUD**: Responsive 2-column asymmetric HUD rendering category-styled interactive cards (weather, news, media, code, insights).
- **Persistent Real Conversation History**: Automatic session logging, auto-titling, search/sort, and instant dialogue restoration.

## Development

```bash
# Install dependencies
npm install

# Start Vite dev server
npm run dev

# Production build
npm run build
```

---

## Architecture Upgrades: Real Storage, Bento HUD, Fast Latency & Calibrated Voice

### 1. Storage Schema & Session Restoration (`historyService.js`)
Conversations are persisted automatically in `localStorage` under `jarvis_chat_history_v1`.

```typescript
interface ConversationRecord {
  id: string;             // 'conv-[timestamp]'
  title: string;          // Auto-generated from first user prompt (capped at 42 chars)
  preview: string;        // First 110 characters of the latest exchange
  updatedAt: string;      // ISO 8601 timestamp
  messages: Array<{ role: 'user' | 'jarvis'; text: string }>;
  cards: CardPanel[];     // Associated telemetry cards
  userId: string;         // 'guest' or authenticated user ID/email
  messageCount: number;
}
```

- **Scope Isolation**: Unauthenticated users are scoped to `'guest'`, displaying a local browser session notice. Authenticated users are scoped to `user.id || user.email`.
- **Restoration Flow**: Clicking any conversation in [History.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/History.jsx) navigates to `Home.jsx` with `state: { conversationId }`. `Home.jsx` and `ChatBox.jsx` immediately mount the dialogue and restore telemetry cards into the HUD.
- **Event Bus**: Dispatches `jarvis_history_updated` events so conversation lists update reactively across tabs and components without full page reloads.

---

### 2. Voice Engine Tuning (`voiceService.js`)
- **Primary Voice Character**: Prioritizes natural, calm Indian/Hindi-accented voices (`Microsoft Madhur Online (Natural)`, `Microsoft Prabhat Online (Natural)`, `Google हिन्दी`, and Apple `Rishi`).
- **Script-Aware Pronunciation**:
  - **Devanagari Hindi** (`[\u0900-\u097F]`): Routed to `hi-IN` voices (`Madhur`, `Google हिन्दी`, `Hemant`) so Hindi script is pronounced natively and accurately.
  - **Latin English & Hinglish**: Routed to `en-IN` Indian English voices (`Prabhat`, `Rishi`, `en-IN Natural`) so Romanized Hinglish ("*Aaj ka mausam kaisa hai...*") sounds natural and colloquial rather than phonetically broken.
- **Cadence Calibration**: Tuned `rate = 0.98` and `pitch = 0.94` for crisp, natural pacing without sluggishness.
- **Sentence Chunking & Pre-warming**: Breaks long utterances into sentence chunks at punctuation boundaries, bypassing the browser 15-second speech synthesis freeze bug, and pre-warms `speechSynthesis.getVoices()` on initialization.

---

### 3. Latency Optimizations & Fast Response Pipeline
- **Low-Latency Gemini Model**: Configured `@google/genai` to use `gemini-2.5-flash` for high-throughput, low-latency generation.
- **Capped History Payload**: Multi-turn history is capped to the last 8 turns (`history.slice(-8)`), keeping round-trip token overhead minimal.
- **Zero-Delay Speech Pipeline**: In `ChatBox.jsx`, `voiceService.speak()` begins immediately when the response payload arrives from the backend without artificial typing delay blockers.

---

### 4. Dynamic Bento Multi-Card HUD Architecture
- **Asymmetric Grid (`HoloPanel.jsx`)**: Renders cards in a responsive 2-column bento layout on desktop (`md:grid-cols-2`), positioned on the right without occluding the center 3D particle flock.
- **Dynamic Visual Weights**:
  - Primary or single cards span 2 columns (`col-span-2`).
  - Secondary/compact cards sit side-by-side (`col-span-1`).
- **Category-Specific Obsidian Identities (`AdaptiveResultCard.jsx`)**:
  - **Weather**: Atmospheric tint, temperature telemetry, condition badge, humidity and wind stats.
  - **News / Search**: Blue dispatch tint, source badge, live feed timestamp, external source link, and "Ask follow-up" button.
  - **Cinema / Media**: Aspect-ratio poster visual with clean SVG/CSS geometric banner artwork (no broken `/panels/*.jpg` links), rating tags, and genre info.
  - **Code / System**: Dark code container (`#0a0a0a`), syntax typography, and working **Copy Snippet** button with feedback toast.
- **Card Interactivity**:
  - **Expansion Modal**: Clicking any card opens a clean dark-mode modal with full telemetry details, source links, and code blocks.
  - **Contextual Follow-up**: Clicking "Ask follow-up" directly dispatches a follow-up query (`"Tell me more about [Card Title]"`) straight into the active JARVIS console.

---

## Stability & Audit Fixes (`// [STABILITY-FIX]:`)

1. **Voice Cancellation & `busy` Deadlock Prevention (`voiceService.js`, `ChatBox.jsx`)**
   - Added `speechSessionId` and `onCancelCallback` in `voiceService.js` so interrupting speech via typing or console close clears `busy` cleanly instead of leaving input controls locked.
   - Retained active `SpeechSynthesisUtterance` instances in `activeUtterances` until `onend`/`onerror` fires to prevent browser garbage collection mid-sentence, and added a 35ms yield guard when interrupting active browser synthesis.

2. **Bento HUD Tag Lockout & Session Card Retention (`HoloPanel.jsx`, `ChatBox.jsx`)**
   - Derived `activeTag` and `activeExpandedCard` in `HoloPanel.jsx` so switching to new card batches with different tags automatically resets to `'ALL'` and closes stale card modals.
   - Updated `ChatBox.jsx` to retain and deduplicate session cards across turns (`id`/`title`) instead of wiping the HUD when a follow-up turn returns `cards: []`.

3. **Console Close, Auth Scope & History Clear (`Home.jsx`, `App.jsx`, `Accounts.jsx`, `ChatHistorySection.jsx`)**
   - Closing `ChatBox` (`handleConsoleClose`) now clears HUD `panels`, resets `restoredConversation` to `null`, clears `latestCaption`, and resets mood state to `'idle'`.
   - Added stable `id` and `email` to `demoUser` in `App.jsx` and wired `Accounts` → `ChatHistorySection` "Clear All" to `historyService.clearHistory()`.

4. **UI, CSS & Voice/Tool Guardrails (`Home.jsx`, `AdaptiveResultCard.jsx`, `Sections.jsx`, `index.css`, `geminiService.js`)**
   - Shifted side-by-side `HoloPanel` layout to `lg+` (`1024px+`) so `md` tablets keep comfortable width for `ChatBox` with cards stacked underneath.
   - Rendered live `latestCaption` inside Voice-Only mode, aligned `listening` ambient glow (`bg-cyan-400/15`) with `ParticleField.jsx`, and kept the status ribbon accurate while speaking during `happy`/`alert` moods.
   - Added `@keyframes fade-in` / `.animate-fade-in` in `index.css`, restored the `clock` card renderer and `imageUrl` error fallback with dark text scrim in `AdaptiveResultCard.jsx`, and made `Sections.jsx` Quick Directives clickable.
   - Added an `EN`/`HI` (`en-IN`/`hi-IN`) speech recognition toggle in `ChatBox.jsx`, safe content-type checking in `chatService.js`, anti-hallucination live-data guardrails in `geminiService.js`, and resolved all ESLint errors and backend unused imports.

---

## Full-Stack Supabase Setup & Database Schema (`// [FULLSTACK-WIRE]:`)

### 1. Environment Setup
1. Copy `jarvis/.env.example` to `jarvis/.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Copy `server/.env.example` to `server/.env` and fill in `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_ANON_KEY`), and `KEYS_ENCRYPTION_SECRET`.

### 2. Supabase SQL Schema (Paste into Supabase SQL Editor)

```sql
-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  role text default 'Operator',
  timezone text default 'Asia/Kolkata (IST)',
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. User Preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text default 'dark',
  notifications boolean default true,
  voice_enabled boolean default true,
  language text default 'en',
  save_history boolean default true,
  updated_at timestamptz default now()
);

alter table public.user_preferences enable row level security;

create policy "Users can view own preferences"
  on public.user_preferences for select
  using (auth.uid() = user_id);

create policy "Users can insert own preferences"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

create policy "Users can update own preferences"
  on public.user_preferences for update
  using (auth.uid() = user_id);

-- 3. Cloud Conversations & Cards
create table if not exists public.conversations (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  preview text,
  messages jsonb not null default '[]'::jsonb,
  cards jsonb not null default '[]'::jsonb,
  message_count int not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_conversations_user_updated
  on public.conversations (user_id, updated_at desc);

alter table public.conversations enable row level security;

create policy "Users can view own conversations"
  on public.conversations for select
  using (auth.uid() = user_id);

create policy "Users can insert own conversations"
  on public.conversations for insert
  with check (auth.uid() = user_id);

create policy "Users can update own conversations"
  on public.conversations for update
  using (auth.uid() = user_id);

create policy "Users can delete own conversations"
  on public.conversations for delete
  using (auth.uid() = user_id);

-- 4. Encrypted User API Keys Vault
create table if not exists public.user_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  provider text not null,
  encrypted_key text not null,
  key_hint text not null,
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

alter table public.user_api_keys enable row level security;

create policy "Users can view own api key hints"
  on public.user_api_keys for select
  using (auth.uid() = user_id);

create policy "Users can insert own api keys"
  on public.user_api_keys for insert
  with check (auth.uid() = user_id);

create policy "Users can update own api keys"
  on public.user_api_keys for update
  using (auth.uid() = user_id);

create policy "Users can delete own api keys"
  on public.user_api_keys for delete
  using (auth.uid() = user_id);
```

---

## Two-Stage Cinematic Workspace, Dual 3D Engine & White/Black Theme (`// [FINAL-HUD]:`)

1. **Global Switchable 3D Centerpiece (`App.jsx`, `ParticleField.jsx`, `constants/shapes.js`)**
   - `<ParticleField />` is mounted globally (`fixed inset-0 w-screen h-screen pointer-events-none z-0`) across all routes.
   - **Glass Orb (`visualMode: 'orb'`)**: Custom Fresnel & iridescent refraction shader sphere with inner plasma core, specular highlights, and soft floor halo that pulses smoothly with assistant mood/voice states.
   - **28 Morphing 3D Particle Formations (`visualMode: 'dots'`, 3,500 dots)**: Morphs seamlessly across `flock`, `humanoid`, `brain`, `eye`, `hand`, `dna`, `heart`, `arc_reactor`, `gyroscope`, `atom`, `globe`, `satellite`, `shield`, `prism`, `crown`, `hourglass`, `compass`, `soundwave`, `galaxy`, `saturn`, `torus_knot`, `tesseract`, `mobius`, `vortex`, `infinity`, `wave_grid`, `phoenix`, and `supernova`. Supports manual selection or automatic mood/keyword syncing (`weather` → `globe`, `movie` → `prism`, `code` → `tesseract`).
   - **White & Black Theme Contrast**: Dark theme renders `THREE.AdditiveBlending` luminous dots and rim-lit dark glass; White theme switches dots to `THREE.NormalBlending` high-contrast saturated tones and gives the Orb vivid pink/cyan/violet internal refraction + drop shadow halo.

2. **Global White / Black Theme (`AuthContext.jsx`, `index.css`, `Navbar.jsx`, `PreferencesSection.jsx`)**
   - Applies `.theme-dark` (`#080808`) or `.theme-light` (`#F5F5F7`) on `document.documentElement`, synced via `localStorage` (`jarvis_theme_v1`) and Supabase `user_preferences.theme`, with a quick Sun/Moon toggle in `Navbar.jsx`.

3. **Two-Stage Home (`Home.jsx`, `Sections.jsx`)**
   - **Stage 1 (`!aiMode`)**: Full-viewport editorial hero with scroll-driven `window.scrollY` parallax preview HUD cards, centered **Start AI Mode** button, and 3 scroll-animated showcase sections below the fold.
   - **Stage 2 (`aiMode === true`)**: `h-screen overflow-hidden` pure AI workspace with a slim **2nd Sub-Header Bar** (Live Status, Glass Orb / 3D Dots toggle, 28-Shape selector, Voice+Chat / Voice-Only, Session Log, Loop, New Chat, Exit AI Mode).

4. **Non-Overlapping Spatial Layout (`ChatBox.jsx`, `HoloPanel.jsx`)**
   - **Centered Bottom Command Dock (`ChatBox.jsx`)**: Anchored at bottom-center with quick-prompt suggestion pills, sleek `"Ask me anything..."` input card, Voice/Language/Log action row, and a collapsible Conversation + *"What's Done So Far"* timeline drawer.
   - **Left & Right Spatial Wings (`HoloPanel.jsx`)**: Distributes up to 6 cards across `left-5` and `right-5` peripheral wings (`top-28 bottom-44`) on desktop (`lg+`) and a compact rail above the dock on mobile/tablet—never overlapping the center 3D centerpiece or the bottom Command Dock.

---

## UI & 3D Particle Refinement (`// [HUD-POLISH]:`)

1. **Unified Full-Screen 3D Particle Engine (`ParticleField.jsx`, `constants/shapes.js`)**
   - Removed the Glass Orb shader sphere and all `visualMode` toggles; the 3D particle dot field (3,500 crisp glowing sprites) is now the sole centerpiece.
   - Scaled formations up (`~1.92x`) and widened camera framing (`FOV 62`, closer camera depth) so shapes span the viewport boldly edge-to-edge while preserving `THREE.AdditiveBlending` (Dark) and `THREE.NormalBlending` (Light) contrast.
   - Default shape is `'auto'` (**Auto • Chat Sync**), starting in a wide ambient `flock` and automatically morphing based on prompt + AI reply keywords and mood (`prism`/`crown` for cinema, `globe` for weather, `tesseract`/`arc_reactor` for code/tech, `saturn`/`galaxy`/`atom` for space/science, `dna`/`heart`/`humanoid` for biology/health, `brain`/`compass` for strategy, `soundwave` for voice, `shield`/`gyroscope` for alerts).

2. **Global 3D Shape Switcher in Main Header (`Navbar.jsx`, `App.jsx`)**
   - Lifted `selectedShape` (`'auto'` + 28 shapes) into `App.jsx` and added a sleek `✦ Shape: Auto` pill popover directly in `Navbar.jsx` next to the Sun/Moon theme toggle—usable on any page (`Home`, `History`, `Accounts`, `Login`, `Signup`).

3. **Decluttered Controls, Wide Frosted Chat Dock & Light-Mode Contrast (`Home.jsx`, `ChatBox.jsx`)**
   - Removed `Voice Only` toggle, `Preview: Switch to Glass Orb`, and the duplicate `Session Log` button from the 2nd Sub-Header Bar.
   - Widened the centered bottom Command Dock (`max-w-4xl`) with ultra-sleek frosted glass (`bg-[#0a0a0a]/45` Dark / `bg-white/60` Light, `backdrop-blur-2xl`) and a single `Log (N)` button for the Conversation + *"What's Done So Far"* drawer.
   - Fixed Light-Theme contrast on the 4 Stage 1 perimeter parallax cards (`bg-white/85`, `text-neutral-900`, `text-neutral-600`) and paired **Start AI Mode** with **Explore Features ↓**.

---

## Live Search, Weather Telemetry & Automatic Card Images (`// [LIVE-ENGINE]:`)

1. **Live Google Search Grounding & Context (`server/services/geminiService.js`)**
   - Enables native Google Search grounding (`tools: [{ googleSearch: {} }]`) on Gemini API calls so JARVIS queries the live web for breaking news, sports, prices, and real-time facts instead of reporting offline limitations.
   - Injects current UTC/IST date and time dynamically into `systemInstruction` along with explicit live-connected instructions and 10-turn conversation memory (`history.slice(-10)`).
   - Preserves automatic 800ms retry + 503/429 model failover across `[GEMINI_MODEL || 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite']`, plus grounded source URL extraction.

2. **Zero-Key Live Weather Telemetry (`server/services/weatherService.js`)**
   - Detects weather queries, extracts city names (defaulting to Pune if omitted), resolves coordinates via Open-Meteo Geocoding, and fetches real-time temperature, feels-like temperature, humidity, wind speed, and WMO weather conditions from Open-Meteo Forecast.
   - Injects verified telemetry into Gemini's prompt context and prepends a live weather card to the response panels.

3. **Automatic Real Card Image Enrichment (`server/services/mediaEnricher.js`, `server/controllers/chatController.js`)**
   - Runs every generated card through `enrichCardsWithImages(cards)` before returning the JSON response:
     - **Cinema / Movie / TV Cards**: Queries TMDB (`/search/multi` with `TMDB_API_KEY`) to attach `imageUrl` (`w500` poster), `backdropUrl` (`w780`), `rating`, and `releaseYear`.
     - **All Other Cards (Zero-Key Cascade)**: Queries Wikipedia REST Summary API (`originalimage.source` / `thumbnail.source`) → Openverse API (`results[0].url` / `thumbnail`, zero-key) → optional Pixabay API (`PIXABAY_API_KEY` if configured).
   - [AdaptiveResultCard.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/AdaptiveResultCard.jsx) renders `imageUrl` at the top of every card (`h-48`/`h-52` cinema poster with rating/year badges; `h-40`/`h-44` landscape cover for other cards) with smooth fade-in and gradient error fallbacks, while `historyService.js` persists `imageUrl`, `rating`, and `releaseYear` in History.

---

## Live AI Search Engine (`server/services/webSearchService.js`)
- **Quota-Free Server-Side Web Search**: Replaces Gemini's native `googleSearch` tool (avoiding 429 grounding quota limits on the free tier) with a dedicated server-side search pipeline:
  - Uses **Tavily Search API** (`https://api.tavily.com/search`) when `TAVILY_API_KEY` is configured.
  - Defaults to **DuckDuckGo HTML** (`https://html.duckduckgo.com/html/?q=...`) + **Wikipedia OpenSearch** fallback (completely zero-key) to extract top 5 live titles, decoded URLs, and snippets.
- **Grounded Synthesis & Source Cards**: Injects live web results + current date/time into Gemini's prompt and returns clickable `web_source` cards enriched with real images via `mediaEnricher.js`.

---

## Adaptive Dual-Layer Card Framing & Rich Card Reader Modal
- **Zero-Crop Dual-Layer Framing ([AdaptiveMediaFrame.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/AdaptiveMediaFrame.jsx) & [AdaptiveResultCard.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/AdaptiveResultCard.jsx))**:
  - Card thumbnails (`h-44`) and modal hero banners (`h-64 sm:h-72`) render two layered views of `imageUrl`:
    - **Layer 1 (Ambient Fill)**: Blurred background (`blur-xl scale-110 opacity-35 object-cover`) that fills edge margins on vertical portraits, posters, and covers without harsh black bars.
    - **Layer 2 (Crisp Subject)**: Centered crisp foreground (`object-contain` for portraits, posters, and banners; `object-cover object-top` for standard ~16:9 wide photos) so faces, titles, movie posters, and logos stay uncropped.
- **Full Article & Source Enrichment ([mediaEnricher.js](file:///Users/amitrao/Desktop/JARVIS/server/services/mediaEnricher.js) & [webSearchService.js](file:///Users/amitrao/Desktop/JARVIS/server/services/webSearchService.js))**:
  - `enrichCardsWithImages` attaches `article` (2–3 paragraph overview combining Gemini details, Wikipedia REST `/page/summary` extract / OpenSearch resolution, TMDB overview, and live search highlights), `sources` (3–4 live web search results with `title`, `url`, `snippet`, `sourceDomain`), and `googleSearchUrl`.
- **Rich Intelligence Modal ([HoloPanel.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/HoloPanel.jsx))**:
  - Clicking any card opens a scrollable `max-w-3xl` reader modal displaying the uncropped dual-layer hero photo banner, category & cinema rating/year badges, multi-paragraph structured article reader, clickable **Related Search Results** cards with domain badges, an **"Open Google Search ↗"** link, and **"Ask Follow-up in JARVIS →"** action.

---

## JARVIS v2 (Phase 1): Zero-API Local Routing, Single-Pass Tool Execution & Optional Local Ollama
- **Sandboxed Device & Workspace Executor ([deviceAgentService.js](file:///Users/amitrao/Desktop/JARVIS/server/services/deviceAgentService.js))**:
  - `run_app_action({ app, action, params })`: Executes inside-app actions safely with `on run argv` AppleScript parameter passing across `spotify` (`play`, `pause`, `toggle`, `next`, `previous`, `play_track_uri`, `search_and_open`), `notes` (`create_note`, `list_recent_notes`), `reminders` (`create_reminder`), `calendar` (`create_event`), `chrome`/`safari` (`open_tab`, `google_search`, `get_active_tab`), `finder` (`reveal_workspace`, `open_folder` restricted to `workspace`, `downloads`, `desktop`, `documents`), `clipboard` (`set_clipboard`, `get_clipboard`), and `terminal` (`run_workspace_check` restricted to allowlisted `git status`, `npm run build`, `ls -la`, `node -v` inside `~/JARVIS_Workspace`).
  - `write_code_file({ filename, language, content, openInEditor })`: Strictly confines file writes inside `~/JARVIS_Workspace` (blocking `../`, absolute paths, `~`, and symlink escapes) and optionally opens in VS Code via `execFile('code', [fullPath])`.
  - `control_mac_system({ action, value })`: Executes strictly allowlisted macOS `osascript` actions (`set_volume`, `mute`, `unmute`, `open_app` for Chrome, Safari, VS Code, Spotify, Terminal, Finder, Notes, Calendar, Reminders, plus `notify` and `create_reminder` using safe `argv` passing).
  - `open_web_url({ url })`: Validates `https://` protocol before calling `execFile('open', [url])`.
  - `get_system_telemetry()`: Returns CPU cores, load average, free/total RAM, uptime, and `~/JARVIS_Workspace` path.
- **Zero-API Local Intent Router ([localIntentRouter.js](file:///Users/amitrao/Desktop/JARVIS/server/services/localIntentRouter.js) & [chatController.js](file:///Users/amitrao/Desktop/JARVIS/server/controllers/chatController.js))**:
  - Intercepts deterministic commands (`open <app>`, `set volume to <0-100>%`, `volume <0-100>`, `mute`, `unmute`, `system status` / `cpu` / `ram` / `telemetry`, `open https://...`) before Gemini runs, returning the spoken confirmation + `device_action` card with **0 Gemini API calls**.
- **Single-Pass Function Calling & Optional Local Ollama ([geminiService.js](file:///Users/amitrao/Desktop/JARVIS/server/services/geminiService.js))**:
  - **Optional Ollama (`USE_LOCAL_OLLAMA=true`)**: Routes coding/agent prompts to `http://localhost:11434/v1/chat/completions` (`OLLAMA_MODEL` defaulting to `qwen2.5-coder:7b`) with OpenAI-compatible `tools` before seamlessly falling back to Gemini.
  - **Single-Pass Gemini Tool Execution**: Trims history to the last 4 messages for TPM savings, registers the 4 `functionDeclarations`, executes returned `functionCall` parts locally, and returns confirmation text + `device_action` card without a second Gemini confirmation round-trip.
- **Host Action Execution Cards ([AdaptiveResultCard.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/AdaptiveResultCard.jsx) & [HoloPanel.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/HoloPanel.jsx))**:
  - Renders `device_action` cards with a `HOST ACTION` badge, execution mode pill (`ZERO-API LOCAL` / `OLLAMA LOCAL` / `GEMINI AGENT`), formatted code/telemetry preview block, and one-click `Copy Code` button.

---

## JARVIS v2 (Phase 2): Iron Man Spatial AI Cockpit & Neural Hindi/English Voice
- **Zero-Key Neural TTS (`POST /api/tts` via [ttsService.js](file:///Users/amitrao/Desktop/JARVIS/server/services/ttsService.js) & [ttsRoutes.js](file:///Users/amitrao/Desktop/JARVIS/server/routes/ttsRoutes.js))**:
  - Uses `edge-tts-universal` with default Hindi neural voice `hi-IN-MadhurNeural` (`lang='hi'`) and British JARVIS voice `en-GB-RyanNeural` (`lang='en'`) at `rate='+14%'`, stripping markdown/URLs and replacing code fences before streaming `audio/mpeg` bytes with a 5s timeout.
- **SSE Streaming (`POST /api/chat/stream` in [chatController.js](file:///Users/amitrao/Desktop/JARVIS/server/controllers/chatController.js) & [geminiService.js](file:///Users/amitrao/Desktop/JARVIS/server/services/geminiService.js))**:
  - Streams conversational replies live (`event: token` → `event: cards` → `event: done`), prioritizing `matchDirectCommand` (`geminiCalls: 0`) and single-pass tools, while obeying active `voiceLang` (`hi` default spoken conversational Hindi, or `en` concise English).
- **Sentence-Streaming Voice Engine ([voiceEngine.js](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/services/voiceEngine.js))**:
  - Splits incoming tokens on sentence boundaries (`।`, `.`, `!`, `?`, `\n`), prefetches `/api/tts` audio buffers back-to-back, falls back automatically to local `speechSynthesis` (`rate: 1.18`), drives real-time Web Audio `AnalyserNode` `audioLevel` (`0.0–1.0`) into [ParticleField.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/ParticleField.jsx), and exposes an instant `<10ms` `stopAll()` kill-switch bound to **STOP** and `Escape`.
- **Full-Screen Spatial Cockpit ([Home.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/Home.jsx), [SpatialCardDeck.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/SpatialCardDeck.jsx) & [CornerChatDrawer.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/CornerChatDrawer.jsx))**:
  - Full-bleed centered `ParticleField` core with live subtitle caption, up to 4 translucent pointer-draggable 3D-tilting holo-cards (`Swap Slot ⇄`, `Expand ⤢`, `Dismiss ×`), minimal 4-button bottom-center control pill (`Mic`, `STOP`, `VOICE: ON/MUTE`, `हिंदी / EN`), and a touch-to-open bottom-right `CHAT LOG` glass drawer.

---

## JARVIS v2 Final Release (`// [JARVIS-V2-FINAL]:`)
- **Arc-Reactor Amber-Gold & Obsidian Glass Cockpit**:
  - Permanent top HUD header (`h-14`, `J.A.R.V.I.S. / MARK II • SPATIAL OS`), live status pill (`ONLINE • LISTENING / SPEAKING / STANDBY`), `LOCAL HOST` vs `CLOUD / UNIVERSAL` execution mode badge, and Clear Cards / Mute / Session controls.
  - Unified ultra-transparent bottom Command Dock with Mic trigger, inline command input (`Ask JARVIS or speak...` + `↵`), ghost-tinted `STOP` kill-switch (`<10ms` + `Esc`), Mute toggle, `VOICE: HI` / `VOICE: EN` switcher, and a bottom-right `HISTORY` drawer with search, `TEXT: EN/HI` toggle, and multi-line composer.
- **Locked Default Hindi Male Voice + English Screen Text**:
  - Migrated to `jarvis_voice_lang_v2 = 'hi'` (`hi-IN-MadhurNeural`, `rate: '+2%'`, `pitch: '-4Hz'`, male browser fallback) while keeping `jarvis_text_lang_v2 = 'en'` and `1150ms` auto-silence SpeechRecognition submission.
- **Universal Cross-Device Actions & PWA ([clientActionService.js](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/services/clientActionService.js) & [manifest.json](file:///Users/amitrao/Desktop/JARVIS/jarvis/public/manifest.json))**:
  - Browser-native file download + clipboard copy, `.ics` calendar export + Google Calendar link, native `navigator.share`, and `navigator.getBattery()` / network telemetry fallback, paired with standalone PWA manifest support.

---

## JARVIS v2 Phase A: 3-Tier Persistent Memory & 9 Edge-Case Fixes (`// [JARVIS-V2-MEMORY-EDGE]:`)
- **3-Tier Memory System ([memoryService.js](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/services/memoryService.js), [CornerChatDrawer.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/CornerChatDrawer.jsx), [geminiService.js](file:///Users/amitrao/Desktop/JARVIS/server/services/geminiService.js))**:
  - **Tier 1 (Rolling Window + Session Summary)**: Keeps the last 8 messages verbatim and summarizes earlier session turns into up to 4 bullets in `jarvis_session_summary_v1`.
  - **Tier 2 (Persistent User Profile)**: Stores `preference`, `project`, `stack`, and `personal_note` facts in `jarvis_memory_profile_v1` via `"remember that ..."`, `"yaad rakhna ..."`, `"forget ..."`, `"bhool jao ..."`, auto-extraction, and the inspectable `HISTORY | MEMORY` drawer tab.
  - **Tier 3 (Active Artifact Reference)**: Tracks `lastGeneratedArtifact` (`{ filename, language, content, topic, timestamp }`) so `"save that"`, `"edit that"`, and `"explain line ..."` resolve seamlessly.
  - **Secret Sanitizer**: `sanitizeMemoryText()` strips `sk-...`, `AIza...`, `eyJ...`, `Bearer ...`, and `password=` credentials before persistence.
- **Claude/Gemini Conversational Depth**: Injects `<user_memory>`, `<session_summary>`, and `<active_artifact>` into Gemini's system instructions with concise spoken Hindi summaries alongside detailed structured screen breakdowns.
- **9 Voice, Routing & Spatial UI Hardening Fixes**:
  - 300ms post-speech cooldown + `onend` watchdog, confidence/noise filter (`< 0.45`), >70% speaker echo rejection, Firefox/unsupported SpeechRecognition graceful input auto-focus, interrogative guard in `localIntentRouter.js`, follow-up artifact resolution, credential sanitization, 3D card viewport clamping + `Recenter` top-header button, guest active session reload persistence, and remote-safe `apiClient.js` URL resolution.
