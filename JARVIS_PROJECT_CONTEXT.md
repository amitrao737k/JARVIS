# JARVIS Project Context & Architecture Guide

## 1. Project Overview

**JARVIS** is a personal AI assistant web application inspired by Tony Stark's iconic AI. It pairs a futuristic, dark glassmorphic user interface and an interactive 3D particle flock with Google's Gemini generative AI and multilingual voice capabilities (English, Hindi, Hinglish).

### Core Technology Stack

- **Frontend Framework**: [React 19.2.8](file:///Users/amitrao/Desktop/JARVIS/jarvis/package.json#L13) with [Vite 8.3.0](file:///Users/amitrao/Desktop/JARVIS/jarvis/package.json#L27)
- **Styling**: [Tailwind CSS v4](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/index.css#L1) (via `@tailwindcss/vite` plugin)
- **Routing**: [React Router v7.18.4](file:///Users/amitrao/Desktop/JARVIS/jarvis/package.json#L15) (`BrowserRouter`, `Routes`, `Route`)
- **3D Graphics**: [Three.js 0.186.1](file:///Users/amitrao/Desktop/JARVIS/jarvis/package.json#L16) (WebGL particle flocking system with math-driven physics)
- **Voice / Speech**: Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`, `window.speechSynthesis`) + Web Audio API (`AudioContext` unlocking)
- **Backend Framework**: [Node.js Express 5.3.0](file:///Users/amitrao/Desktop/JARVIS/server/package.json#L18) (ES Modules, CORS, Dotenv)
- **AI Integration**: [@google/genai 2.32.0](file:///Users/amitrao/Desktop/JARVIS/server/package.json#L15) (Google Gen AI SDK with structured JSON schema)

---

## 2. Architecture Map

```mermaid
graph TD
    subgraph Client["Frontend (React + Vite - Port 5173)"]
        UI["UI Pages & Routing<br/>(Home, History, Accounts, Login, Signup)"]
        ThreeCanvas["Three.js Particle Canvas<br/>(ParticleField.jsx - 6 Moods)"]
        Console["ChatBox Console<br/>(Text / Speech Capture)"]
        Holo["HoloPanel & AdaptiveResultCard<br/>(Telemetry HUD)"]
        VoiceEngine["VoiceService<br/>(SpeechRecognition & SpeechSynthesis)"]
        ChatClient["ChatService<br/>(fetch POST /api/chat)"]
    end

    subgraph Server["Backend (Express 5 - Port 5001)"]
        ServerEntry["Express Router<br/>(app.js / server.js)"]
        ChatCtrl["Chat Controller<br/>(chatController.js)"]
        GeminiSvc["Gemini Service<br/>(geminiService.js)"]
    end

    subgraph External["External Cloud Services"]
        GeminiAPI["Google Gemini API<br/>(gemini-3.5-flash via @google/genai)"]
    end

    %% Client Internal Flow
    UI --> ThreeCanvas
    UI --> Console
    UI --> Holo
    Console --> VoiceEngine
    Console --> ChatClient

    %% Client-Server Communication
    ChatClient -- "HTTP POST JSON {message}" --> ServerEntry
    ServerEntry --> ChatCtrl
    ChatCtrl --> GeminiSvc

    %% Server-Gemini Communication
    GeminiSvc -- "generateContent (structured JSON)" --> GeminiAPI
    GeminiAPI -- "JSON {reply, mood, cards}" --> GeminiSvc

    %% Response Return Flow
    GeminiSvc -- "normalize({reply, mood, panels})" --> ChatCtrl
    ChatCtrl -- "HTTP 200 JSON {reply, mood, panels}" --> ChatClient
    ChatClient --> Console
    Console --> Holo
    Console --> VoiceEngine
    Console -- "set Mood state" --> ThreeCanvas
```

### Component Interactivity & Responsibility Flow:
1. **Routing**: Managed by [App.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/App.jsx#L43-L57). Controls page views: Home (`/`), History (`/History`), Account (`/accounts`), Login (`/Login`), and Signup (`/Signup`).
2. **State Management**: Distributed across local React states (`useState`, `useRef`). No global store (Redux/Zustand) is currently implemented.
3. **Voice & 3D Synchronization**: [ChatBox.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/ChatBox.jsx) coordinates user input, prompts [voiceService.js](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/services/voiceService.js), updates mood state in [Home.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/Home.jsx), and triggers dynamic morphing in [ParticleField.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/ParticleField.jsx).
4. **AI & Telemetry HUD**: Gemini responses contain conversational text (`reply`), flock emotion (`mood`), and visual telemetry cards (`panels`) displayed in [HoloPanel.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/HoloPanel.jsx).

---

## 3. File Map

### Workspace Root
- `JARVIS_PROJECT_CONTEXT.md`: This architectural document and onboarding guide.
- `.gitignore`: Top-level git ignore rules for node_modules, build outputs, and environment files.

### Frontend (`jarvis/`)
- [package.json](file:///Users/amitrao/Desktop/JARVIS/jarvis/package.json): Frontend dependencies (`react`, `react-router-dom`, `three`, `@tailwindcss/vite`, `vite`).
- [vite.config.js](file:///Users/amitrao/Desktop/JARVIS/jarvis/vite.config.js): Vite bundler configuration utilizing React and Tailwind v4 plugins.
- [index.html](file:///Users/amitrao/Desktop/JARVIS/jarvis/index.html): HTML entry point mounting `#root`.
- [src/main.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/main.jsx): React application bootstrapping with `StrictMode` and `BrowserRouter`.
- [src/index.css](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/index.css): Global CSS with Tailwind v4 `@import "tailwindcss"`, body radial gradients, and keyframe animations (`holo-in`).
- [src/App.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/App.jsx): Top-level shell rendering `Navbar`, `Routes`, and `Footer`. Holds demo auth state.
- [src/App.css](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/App.css): Starter/template CSS styles (mostly unused).

#### Pages (`jarvis/src/pages/`)
- [Home.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/Home.jsx): Primary console page. Mounts `ParticleField`, ambient glow, title with scroll parallax, speech greeting trigger, `ChatBox`, `HoloPanel`, and `Sections`.
- [Accounts.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/Accounts.jsx): User account settings page hosting 5 modular settings sections.
- [History.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/History.jsx): Historical dialogues log with search and sort controls (displays hardcoded initial mock data).
- [Login.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/Login.jsx): Authentication login screen with form inputs and demo login triggers.
- [Signup.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/Signup.jsx): Account registration form with client-side field validation.

#### Components (`jarvis/src/component/`)
- [Navbar.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/Navbar.jsx): Global navigation bar with brand icon, route links, logged-in user initials badge, logout confirmation modal, and responsive mobile menu.
- [Footer.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/Footer.jsx): Minimal footer with copyright and credits.
- [JarvisLogo.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/JarvisLogo.jsx): Standalone SVG Iron Man arc reactor with 10 magnetic coil segments and center core spark.
- [ParticleField.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/ParticleField.jsx): Three.js particle canvas implementing 2,500-6,000 points, procedural motion math, mouse parallax, and 6 mood states (`idle`, `listening`, `thinking`, `speaking`, `happy`, `alert`).
- [Orb.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/Orb.jsx): Older spherical point-cloud component with 3 states (currently unreferenced in application).
- [ChatBox.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/ChatBox.jsx): Assistant conversation interface. Handles speech recognition, text messaging, loop mode, microphone toggles, and state dispatch.
- [HoloPanel.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/HoloPanel.jsx): Results sidebar rendering the active primary telemetry card and bottom thumbnail gallery.
- [AdaptiveResultCard.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/AdaptiveResultCard.jsx): Category-aware visual card rendering specialized UI for weather, clock, news, cinema, code, or general info.
- [Sections.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/Sections.jsx): Homepage lower section displaying quick prompt directives and assistant system specs.
- [Reveal.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/Reveal.jsx): Reusable scroll-reveal container powered by `IntersectionObserver`.

#### Account Subcomponents (`jarvis/src/component/accounts/`)
- [ProfileSection.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/accounts/ProfileSection.jsx): Agent profile display with local modal editor.
- [SecuritySection.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/accounts/SecuritySection.jsx): Password rotation modal and 2FA status indicator.
- [ChatHistorySection.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/accounts/ChatHistorySection.jsx): Toggle for chat retention and clear history confirmation modal.
- [ApiKeysSection.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/accounts/ApiKeysSection.jsx): OpenAI API key configuration modal.
- [PreferencesSection.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/accounts/PreferencesSection.jsx): Dark/light appearance selector, notifications toggle, and language selector.

#### Services (`jarvis/src/services/`)
- [chatService.js](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/services/chatService.js): API client sending POST requests to `http://localhost:5001/api/chat`.
- [voiceService.js](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/services/voiceService.js): Singleton `VoiceService` managing Web Speech recognition, high-definition neural voice selection, audio unlocking, and speech synthesis.

### Backend (`server/`)
- [package.json](file:///Users/amitrao/Desktop/JARVIS/server/package.json): Server dependencies (`express`, `@google/genai`, `cors`, `dotenv`, `nodemon`).
- [.env](file:///Users/amitrao/Desktop/JARVIS/server/.env): Environment variables (`PORT`, `CLIENT_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`).
- [server.js](file:///Users/amitrao/Desktop/JARVIS/server/server.js): Entry point initializing `dotenv` and starting Express listener on configured port.
- [app.js](file:///Users/amitrao/Desktop/JARVIS/server/app.js): Express app instance, applies CORS, JSON parser, attaches routes, and registers 404/error middlewares.
- [routes/health.js](file:///Users/amitrao/Desktop/JARVIS/server/routes/health.js): Health check endpoint returning `{ ok: true, message: 'jarvis server is running' }`.
- [routes/chat.js](file:///Users/amitrao/Desktop/JARVIS/server/routes/chat.js): Routes `POST /` to `sendMessage` controller.
- [controllers/chatController.js](file:///Users/amitrao/Desktop/JARVIS/server/controllers/chatController.js): Validates incoming payload, invokes `askGemini`, and handles rate-limit/server errors.
- [services/geminiService.js](file:///Users/amitrao/Desktop/JARVIS/server/services/geminiService.js): Google GenAI SDK client, configures system instructions, response schema, invokes model, and normalizes output into `{ reply, mood, panels }`.
- [middleware/errorHandler.js](file:///Users/amitrao/Desktop/JARVIS/server/middleware/errorHandler.js): 404 route handler and global 500 error handler.

---

## 4. Current Working Features vs UI Placeholders

### Verified Working Features
- **Real Gemini AI Communication**: Sending a user prompt via frontend `chatService` reaches Express backend, invokes Google GenAI SDK, and returns structured AI responses.
- **Structured AI Generation**: Gemini follows strict schema formatting returning short spoken text (`reply`), emotional disposition (`mood`), and visual telemetry (`cards`).
- **3D Particle Flock with 6 Moods**: Three.js particle canvas responds dynamically to mood states (`idle`, `listening`, `thinking`, `speaking`, `happy`, `alert`) with distinct particle colors, spin rates, breathing expansions, and wave ripples.
- **Voice Synthesis (TTS)**: Web Speech API reads assistant replies with customized pitch (`0.92`), rate (`0.95`), and priority neural voice selection.
- **Microphone Speech Recognition**: Web Speech `webkitSpeechRecognition` captures speech, generates transcripts, and triggers automated submission.
- **Bilingual & Hinglish Language Detection**: Text analysis automatically distinguishes Devanagari Hindi, Hinglish tokens (`kya`, `kaise`, `mausam`), and English to pick the appropriate regional voice.
- **Single Card Display in Telemetry HUD**: `HoloPanel` successfully renders primary `AdaptiveResultCard` and shows a bottom gallery strip when multiple panels are returned.
- **Scroll Parallax & Visual Aesthetic**: Header parallax fade on scroll, custom SVG arc reactor, glassmorphic styling, and responsive layout.

### UI Placeholders & Non-Persistent Features
- **Authentication**: Entirely simulated in local React state in `App.jsx` (`isDemoLoggedIn = true`). Login/Signup submit handlers do not contact a backend, database, or token session.
- **Conversation History**: [History.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/pages/History.jsx) displays static hardcoded items from October 2026. Conversations conducted in `ChatBox` are ephemeral and are lost upon page reload.
- **Account & Settings Persistence**: Edits in Profile, Security, History, API Keys, and Preferences only mutate local component state and show placeholder feedback toasts.
- **Conversation Context / AI Memory**: Every message sent to Gemini is isolated (`contents: message`). JARVIS has no multi-turn memory of previous exchanges.
- **Card Interactivity**: Cards cannot be clicked to open expanded views, trigger actions, or interact with external tools.
- **Quick Directives**: The directive cards in [Sections.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/Sections.jsx) are non-clickable display cards.
- **Weather & Live Tools**: The weather card displays hardcoded 28°C Pune weather regardless of query, as no live tool/API integration exists.

---

## 5. AI Response Flow

```
[ User Action: Speech / Typed Input ]
                   │
                   ▼
       [ ChatBox.jsx: handleSendText ]
                   │
                   ├─► Set state('thinking') ──► Flock turns Purple & spins fast
                   ├─► Append {role: 'user', text} to messages
                   │
                   ▼
     [ chatService.js: sendChatMessage ]
                   │ (HTTP POST http://localhost:5001/api/chat)
                   ▼
       [ server/app.js & routes/chat.js ]
                   │
                   ▼
    [ chatController.js: sendMessage ]
                   │ (Validates non-empty string)
                   ▼
     [ geminiService.js: askGemini ]
                   │
                   ├─► Google Gen AI SDK (`ai.models.generateContent`)
                   │   Model: gemini-3.5-flash
                   │   System Prompt: Calibrated JARVIS persona
                   │   Schema: { reply: string, mood: enum, cards: array }
                   │
                   ▼
           [ Google Gemini API ]
                   │
                   ▼
      [ Raw JSON Returned to Server ]
                   │
                   ▼
    [ geminiService.js: normalize() ]
                   │
                   ├─► Fallback defaults for missing/malformed fields
                   ├─► Slices cards to maximum of 4
                   ├─► Maps categories ('general','movie','code','tip')
                   │   to tags ('Info','Movie','Code','Tip')
                   │
                   ▼
    [ HTTP 200 Response: { reply, mood, panels } ]
                   │
                   ▼
  [ ChatBox.jsx: Processes Returned Payload ]
                   │
                   ├─► Updates Telemetry: onPanel(panels with unique IDs)
                   ├─► Updates Chat: appends {role: 'jarvis', text: reply}
                   ├─► Sets Mood: onState(mood === 'happy' || 'alert' ? mood : 'speaking')
                   │
                   ▼
    [ voiceService.js: speak({ text: reply }) ]
                   │
                   ├─► Detects language (en, hi, hi-Latn)
                   ├─► Chooses best neural voice
                   ├─► Triggers SpeechSynthesisUtterance
                   │
                   ▼
  [ Speech Ends: onEnd Callback in ChatBox ]
                   │
                   ├─► onState('idle') ──► Flock returns to Orange idle drift
                   ├─► setBusy(false)
                   └─► If continuousMode == true ──► startMicrophoneCapture()
```

---

## 6. Voice System

### Speech Input (Speech-to-Text)
- Utilizes `window.SpeechRecognition || window.webkitSpeechRecognition`.
- Initialized in [voiceService.js](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/services/voiceService.js#L38-L47) with `interimResults: true`, `continuous: false`, `maxAlternatives: 1`.
- When user activates microphone (`toggleMic` in `ChatBox.jsx`), `startMicrophoneCapture` triggers `voiceService.startListening()` and switches 3D mood to `listening`.
- On final transcript, listening stops and `handleSendText(final)` is called automatically.

### Speech Output (Text-to-Speech)
- Powered by `window.speechSynthesis`.
- **Language Analysis**: `detectLanguage()` checks for Devanagari script (`/[\u0900-\u097F]/`) or Hinglish tokens (`kya`, `kaise`, `namaste`, `mausam`, etc.) to choose between `hi-IN` and `en-IN`.
- **Voice Selection Strategy**: Prioritizes Microsoft/Google/Apple high-definition neural voices (`Google UK English Male`, `Daniel`, `Oliver`, `Rishi`, `Kalpana`, `Hemant`).
- **Acoustic Calibration**: Sets `rate = 0.95` and `pitch = 0.92` for a calm, sophisticated British/Indian executive assistant cadence.

### Autoplay & Audio Unlocking
- Web Audio `AudioContext` is created and unlocked via `unlockAudio()` upon the first user interaction ("Initialize Assistant" button).
- If browser policies block speech, `autoplayBlocked` state is raised in `Home.jsx` displaying an "Enable Voice" banner.

### Continuous Mode (Loop)
- When `continuousMode` is active, completion of speech output (`utterance.onend`) automatically invokes `startMicrophoneCapture()`, creating a hands-free conversational loop.

---

## 7. Card System

### Architecture & Supported Card Types
Cards represent visual telemetry returned alongside conversational replies.

- **Backend Categories (`geminiService.js`)**:
  - `general` -> tag: `Info`
  - `movie` -> tag: `Movie`, image: `/panels/movie.jpg`
  - `code` -> tag: `Code`, image: `/panels/code.jpg`
  - `tip` -> tag: `Tip`

- **Frontend Categories Handled in `AdaptiveResultCard.jsx`**:
  - `weather`: Renders temperature (28°C), sky conditions, humidity, and wind grid.
  - `clock`: Renders large time font with `IST (Sync)` badge and date subtitle.
  - `tech` / `sports` / `business` / `world` / `news`: Renders "Live Wire" format with 2-line clamped summary.
  - `movie` / `sci-fi` / `thriller` / `drama`: Renders "Cinema Stark Curated" card.
  - `code` / `snippet` / `tip`: Renders title with a syntax code block `<pre><code>`.
  - `default`: General title and description.

### Card Data Structure
```typescript
interface CardPanel {
  id: string;        // Assigned in ChatBox: `${timestamp}-${index}`
  tag: string;       // e.g., 'Info', 'Movie', 'Code', 'Tip'
  title: string;     // Short headline
  text: string;      // Body content or code snippet
  image?: string;    // Image URL or null
}
```

### Current Rendering & Limitations
- **Single Featured Card Limitation**: Even if the AI sends multiple cards, [HoloPanel.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/component/HoloPanel.jsx) renders only the active card in full size. Additional cards are relegated to a small horizontal gallery at the bottom.
- **Card Overwrite on New Turn**: On each new response, `ChatBox` replaces the `panels` array completely, discarding previously generated cards.
- **Missing Images**: Backend sets image paths `/panels/movie.jpg` and `/panels/code.jpg`, but no `panels/` folder exists in `jarvis/public/`, and `AdaptiveResultCard.jsx` does not render image elements.
- **Static Hardcoding in Weather Card**: The weather card ignores dynamic data from `card.text` and renders static Pune weather values.

---

## 8. Authentication and Conversations

### Guest vs. Logged-in Behavior
- Managed in [App.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/App.jsx) via `isDemoLoggedIn` (defaults to `true`).
- **Navbar**: Shows user initials badge (`AR`) and Logout button when logged in; shows "Sign in" and "Get started" when logged out.
- **Logout Modal**: Displays a confirmation modal explaining that local interface session state will reset.
- **Home Page**: Features guest vs. authorized intelligence console subtitle text.
- **Disconnection Bug**: In [App.jsx](file:///Users/amitrao/Desktop/JARVIS/jarvis/src/App.jsx#L44), `<Route path="/" element={<Home />} />` does not pass `isLoggedIn` or `user` props, meaning `Home.jsx` always defaults to guest mode regardless of `isDemoLoggedIn`.

### Storage & Persistence
- No database (MongoDB, PostgreSQL, SQLite, etc.) is configured.
- No client-side persistence (`localStorage`, `sessionStorage`, or `IndexedDB`) is currently used.
- All session dialogues and account settings reset upon page refresh.

---

## 9. Known Problems and Technical Debt

1. **Typing Over Speech (Roadmap #1)**:
   Typing in the input field does not stop ongoing speech synthesis or reset the flock mood back to `idle`.
2. **Single Card Presentation (Roadmap #2)**:
   Multiple cards generated by Gemini cannot be viewed together in a multi-card feed or grid; only one card is featured at a time in `HoloPanel`.
3. **Non-Interactive Cards (Roadmap #3)**:
   Cards in `HoloPanel` do not pass `onSelect` or support click-to-expand, modal view, or interactive actions.
4. **Voice & Mood Desynchronization (Roadmap #4)**:
   Flock mood during speech stays locked in `happy` or `alert` if returned by Gemini instead of representing active vocal speech; ambient aura color uses red for `listening` whereas particle flock uses cyan.
5. **Lack of Conversation History / Memory (Roadmap #5)**:
   `geminiService.js` sends only `contents: message`, with no previous turns or context. Multi-turn context is not supported.
6. **"Enable Voice" Retry Bug (Roadmap #6)**:
   In `Home.jsx`, `greetingSpokenRef.current` is set to `true` before speech executes. If audio autoplay is blocked, clicking "Enable Voice" hits `if (greetingSpokenRef.current) return;` and fails to replay.
7. **`latestCaption` Not Rendered (Roadmap #7)**:
   `latestCaption` state is updated in `Home.jsx` on greetings and chat responses, but is never rendered anywhere in the JSX.
8. **Undefined Close Behavior (Roadmap #8)**:
   Clicking ✕ on `ChatBox` calls `onClose={() => setStarted(false)}` without cancelling speech, stopping listening, or clearing telemetry panels.
9. **Background & Glow Inconsistency (Roadmap #9)**:
   `Home.jsx` hardcodes `bg-[#080808]` while `App.jsx` and `index.css` define `bg-slate-950` with radial gradients, causing visual background discrepancies between Home and other pages.
10. **Lack of Real Live Tools (Roadmap #10)**:
    JARVIS has no external tool execution for live weather, time, or system operations; `AdaptiveResultCard` uses hardcoded mock weather.
11. **Mock History & Storage (Roadmap #11)**:
    `History.jsx` displays 3 static mock cards with no backend connection or link to live chat sessions.
12. **Prop Drilling Gap in App.jsx**:
    `Home.jsx` does not receive `isLoggedIn` and `user` props from `App.jsx`.
13. **Dead Code in ChatBox.jsx**:
    `fakeReply()` and `panelsFor()` remain defined in `ChatBox.jsx` but are never called.
14. **Unused Orb Component**:
    `Orb.jsx` is present in the repository but completely unused.
15. **Unused Import in Backend**:
    `import exp from "constants";` in [server/routes/health.js](file:///Users/amitrao/Desktop/JARVIS/server/routes/health.js#L1).
16. **Hardcoded API URL**:
    `chatService.js` points to `http://localhost:5001` directly rather than using a Vite proxy or environment configuration.

---

## 10. Development Roadmap

### Immediate Tasks (Preserve Exact Order)
1. **Stop speech when typing and correctly reset state.**
2. **Support multiple cards per AI response.**
3. **Make cards clickable and interactive.**
4. **Synchronize 3D flock mood with voice activity.**
5. **Implement conversation context/memory.**
6. **Fix Enable Voice retry bug.**
7. **Display latestCaption on screen.**
8. **Decide and implement behaviour when closing a conversation.**
9. **Fix Home background/glow inconsistency with other pages.**
10. **Add real tools such as weather and time.**
11. **Save conversations in a database and make History functional with persistent data.**

### Additional Improvement Goals
- More visually interesting adaptive cards
- Cards with relevant images
- Different card sizes and layouts
- Intelligent card positioning
- Expandable/clickable cards
- Better card animations
- Better voice quality
- Faster speech response
- More natural conversation

---

## 11. Future Coding Rules

The following permanent rules govern all future development on this project:

- **Always inspect existing code before changing it.**
- **Never assume functionality exists just because a UI element exists.**
- **Never make unnecessary rewrites.**
- **Preserve the current visual design.**
- **Preserve the Home page layout.**
- **Preserve the Three.js animation and its six moods unless specifically authorized.**
- **Use React and the project’s existing Tailwind CSS approach.**
- **Avoid adding dependencies unless genuinely necessary.**
- **Never hardcode secrets.**
- **Never expose API keys in frontend code.**
- **Keep changes focused on the requested task.**
- **Avoid breaking existing functionality.**
- **For major changes, investigate first, create a plan, and wait for approval before implementation.**
- **For small, clearly defined bug fixes, explain the issue and make the minimal fix.**
- **Run relevant checks after changes.**
- **Never claim something is tested if it wasn’t actually tested.**
- **Report changed files, what changed, verification results, and remaining issues after every task.**


---

## 12. Changelog: Core Conversation Flow & Multi-Turn Memory Stabilization

### Files Modified & Fixes Applied

1. **`jarvis/src/pages/Home.jsx`**
   - **Autoplay Greeting Deadlock**: Replaced premature assignment of `greetingSpokenRef.current = true` with assignment inside `onStart`, and reset `greetingSpokenRef.current = false` inside `onError`.
   - **Result**: If the browser blocks speech autoplay, clicking "Enable Voice" now successfully triggers the greeting.

2. **`jarvis/src/App.jsx`**
   - **Auth Props Forwarding**: Passed `isLoggedIn={isDemoLoggedIn}` and `user={demoUser}` into `<Home />`.
   - **Result**: Home page displays the authorized user header and personalized greeting instead of remaining stuck in guest mode.

3. **`jarvis/src/component/ChatBox.jsx`**
   - **Typing Over Speech**: Added `handleInputChange` to stop speech via `voiceService.stopSpeaking()` and reset state to `'idle'` immediately when user types in the input box.
   - **Console Close Cleanup**: Added `handleClose` to ensure `voiceService.stopListening()`, `voiceService.stopSpeaking()`, and `onState('idle')` run when the user clicks ✕.
   - **Chat Reset Cleanup**: Added `voiceService.stopListening()`, `voiceService.stopSpeaking()`, and `onState('idle')` to `resetChat`.
   - **Unmount Cleanup**: Added state reset on component unmount.
   - **Multi-Turn Message Capture**: Sliced the last 10 messages from session state (`messages.slice(-10)`) and passed them to `sendChatMessage()`.

4. **`jarvis/src/services/chatService.js`**
   - **Dynamic API URL**: Replaced hardcoded URL with `import.meta.env.VITE_API_URL || 'http://localhost:5001'`.
   - **History Forwarding**: Extended `sendChatMessage(message, history = [])` to include conversation history in the request payload.

5. **`server/controllers/chatController.js`**
   - **History Parameter Handling**: Extracted `history` from `req.body` and passed `Array.isArray(history) ? history : []` to `askGemini`.

6. **`server/services/geminiService.js`**
   - **`@google/genai` Multi-Turn Array**: Formatted `history` into `{ role: 'user' | 'model', parts: [{ text }] }`.
   - **Strict Alternation & Sanitization**: Coalesced consecutive duplicate roles, dropped leading model greeting to start with a user turn as required by Gemini, and appended the new user prompt as the final turn.
   - **Preserved System Prompt & Output Schema**: Retained `systemInstruction` and `{ reply, mood, cards }` structured JSON schema intact.

### How the Multi-Turn Conversation Flow Works
- The frontend client captures the last 10 turns of the active conversation.
- These turns are forwarded in the POST `/api/chat` payload alongside the new prompt.
- The backend sanitizes and formats the history into alternating `'user'` and `'model'` turns for the Gemini SDK.
- Gemini receives the prior conversational context along with its strict output schema, allowing context retention (e.g., remembering prior queries, user details, follow-up instructions) while continuing to return calibrated spoken replies, mood states, and visual cards.

---

## 13. Changelog: Real History Persistence, Bento Multi-Card HUD, Latency Reduction & Indian Neural Voice

### Files Created & Modified
1. **`jarvis/src/services/historyService.js` (Created)**: Centralized local persistence service scoping dialogues by user/guest ID, auto-titling from user prompts, and broadcasting reactive history update events.
2. **`jarvis/src/pages/History.jsx` (Modified)**: Replaced mock data with real conversations loaded from `historyService`. Implemented search filtering, multiple sort options, single-conversation deletion, clearing history, and click-to-restore into `Home.jsx`.
3. **`jarvis/src/component/HoloPanel.jsx` (Modified)**: Replaced single-card view with responsive 2-column asymmetric bento grid. Added card tag filtering strip and an expansion modal with "Ask Follow-up" prompt dispatch.
4. **`jarvis/src/component/AdaptiveResultCard.jsx` (Modified)**: Category-specific dark-mode identities (Weather, News, Cinema, Code, Insights) with working code copying, SVG artwork fallback (eliminating broken `/panels/*.jpg` links), and follow-up triggers.
5. **`jarvis/src/component/ChatBox.jsx` (Modified)**: Connected real-time `historyService.saveConversation` on every message exchange, added imperative `sendPrompt` via `forwardRef`, enabled conversation thread restoration via `initialConversation`, and removed typing delay blockers before calling `voiceService.speak`.
6. **`jarvis/src/pages/Home.jsx` (Modified)**: Wired `useLocation` state to restore dialogues and cards from `History.jsx`, linked `chatBoxRef` for HoloPanel follow-ups, and expanded sidebar width for 2-column bento grids.
7. **`jarvis/src/App.jsx` (Modified)**: Forwarded auth props to `<History isLoggedIn={isDemoLoggedIn} user={demoUser} />`.
8. **`jarvis/src/services/voiceService.js` (Modified)**: Tuned to natural Indian/Hindi vocal character. Script-aware routing: Devanagari Hindi to `hi-IN` neural voices (`Madhur`, `Google हिन्दी`, `Hemant`) and Latin English/Hinglish to `en-IN` neural voices (`Prabhat`, `Rishi`). Calibrated rate (0.98), pitch (0.94), and startup voice pre-warming.
9. **`server/services/geminiService.js` (Modified)**: Switched default model to low-latency `gemini-2.5-flash`, capped conversation context payload to last 8 turns, streamlined system prompt, and expanded card schema to include `size`, `metrics`, `url`, and `imageUrl`.
