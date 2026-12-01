import { Link } from 'react-router-dom';
import Reveal from './Reveal';

const quickCommands = [
  { prompt: 'What is the current time in Pune?', category: 'Time', lang: 'English' },
  { prompt: 'Mausam kaisa hai aaj?', category: 'Weather', lang: 'Hinglish' },
  { prompt: 'Show me movie recommendations for tonight', category: 'Media', lang: 'English' },
  { prompt: 'Namaste JARVIS, aap kya kar sakte hain?', category: 'General', lang: 'Hindi' },
];

// [HUD-POLISH]: Stage 1 Below-the-Fold Scroll Showcase Sections aligned with unified 28-Shape 3D Particle Core
export default function Sections({ isLoggedIn = false, onSelectPrompt, onStartAiMode }) {
  return (
    <div id="features-showcase" className="mx-auto w-full max-w-6xl px-6 py-24 font-sans space-y-28">
      
      {/* Showcase Section 1: Neural Voice & Multilingual Cognition */}
      <Reveal>
        <section className="rounded-3xl border border-[#292929] bg-[#141414]/75 backdrop-blur-xl p-8 sm:p-12 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-[#E5484D]"></span>
                <span className="text-[11px] font-mono uppercase tracking-widest text-[#E5484D]">
                  01 / Neural Voice &amp; Multilingual Cognition
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F5F5]">
                Speak Naturally in English, Hindi, or Hinglish
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#A3A3A3] max-w-md leading-relaxed">
              Script-aware Indian neural synthesis routes Devanagari Hindi to native Hindi voices and Latin English/Hinglish to calibrated Indian English cadence.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickCommands.map((cmd, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectPrompt?.(cmd.prompt)}
                className="text-left p-4 rounded-2xl bg-[#101010] border border-[#292929] hover:border-[#E5484D]/60 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between text-[10px] text-[#737373] mb-2">
                  <span className="uppercase font-mono group-hover:text-[#E5484D] transition-colors">
                    {cmd.category}
                  </span>
                  <span className="text-[#A3A3A3]">{cmd.lang}</span>
                </div>
                <p className="text-xs text-[#F5F5F5] font-medium leading-relaxed">
                  &ldquo;{cmd.prompt}&rdquo;
                </p>
              </button>
            ))}
          </div>
        </section>
      </Reveal>

      {/* Showcase Section 2: Adaptive Spatial Cards & 28-Shape 3D Particle Matrix */}
      <Reveal delay={100}>
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-[#292929] bg-[#141414]/75 backdrop-blur-xl p-8 shadow-xl">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#A3A3A3]">
                02 / Full-Screen 3D Particle Engine
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-semibold text-[#F5F5F5] mb-3">
              28 Context-Synced 3D Formations
            </h3>
            <p className="text-xs sm:text-sm text-[#A3A3A3] leading-relaxed mb-5">
              3,500 full-viewport particles morph smoothly across 28 procedural 3D shapes—auto-synced to your conversation topic and AI mood, or manually selectable from the header anytime.
            </p>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-[#A3A3A3]">
              {['Arc Reactor', 'Tesseract', 'DNA Helix', 'Planetary Globe', 'Neural Brain', 'Supernova'].map((tag) => (
                <span key={tag} className="px-2.5 py-1 rounded-full bg-[#101010] border border-[#292929]">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#292929] bg-[#141414]/75 backdrop-blur-xl p-8 shadow-xl">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#E5484D]"></span>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#A3A3A3]">
                03 / Adaptive Spatial HUD
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-semibold text-[#F5F5F5] mb-3">
              Zero-Overlap Peripheral Telemetry
            </h3>
            <p className="text-xs sm:text-sm text-[#A3A3A3] leading-relaxed mb-5">
              Structured AI cards for cinema, weather, code snippets, and insights distribute cleanly across the left and right wings—keeping the center 3D core completely unobstructed.
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#101010] border border-[#292929] p-3">
                <span className="block text-[10px] font-mono text-[#E5484D] uppercase">Bento Cards</span>
                <span className="text-[#F5F5F5] font-medium">Interactive Modals</span>
              </div>
              <div className="rounded-xl bg-[#101010] border border-[#292929] p-3">
                <span className="block text-[10px] font-mono text-emerald-400 uppercase">Code Blocks</span>
                <span className="text-[#F5F5F5] font-medium">One-Click Copy</span>
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* Showcase Section 3: Encrypted Cloud Memory + Final START AI MODE Trigger */}
      <Reveal delay={150}>
        <section className="rounded-3xl border border-[#292929] bg-[#141414]/80 backdrop-blur-xl p-8 sm:p-12 text-center shadow-2xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#101010] border border-[#292929] text-[10px] font-mono uppercase tracking-widest text-[#A3A3A3] mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            04 / Encrypted Cloud Memory &amp; RLS
          </span>
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#F5F5F5] mb-3">
            Ready to Enter the Workspace?
          </h2>
          <p className="text-xs sm:text-sm text-[#A3A3A3] max-w-xl mx-auto leading-relaxed mb-8">
            {isLoggedIn
              ? 'Your Supabase cloud archive, preferences, and AES-256-GCM encrypted key vault are synchronized and ready.'
              : 'Converse immediately in local Guest Mode, or sign in to permanently sync dialogues and spatial cards across devices.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartAiMode}
              className="rounded-full bg-[#E5484D] hover:bg-[#F05B60] px-8 py-3 text-xs sm:text-sm font-semibold uppercase tracking-widest text-white shadow-[0_0_25px_rgba(229,72,77,0.4)] transition-all cursor-pointer"
            >
              Start AI Mode
            </button>
            {!isLoggedIn ? (
              <Link
                to="/Login"
                className="rounded-full border border-[#292929] bg-[#101010] hover:border-[#383838] px-6 py-3 text-xs sm:text-sm font-medium text-[#F5F5F5] transition-colors"
              >
                Sign in to Sync
              </Link>
            ) : (
              <Link
                to="/History"
                className="rounded-full border border-[#292929] bg-[#101010] hover:border-[#383838] px-6 py-3 text-xs sm:text-sm font-medium text-[#F5F5F5] transition-colors"
              >
                View Cloud History
              </Link>
            )}
          </div>
        </section>
      </Reveal>
    </div>
  );
}
