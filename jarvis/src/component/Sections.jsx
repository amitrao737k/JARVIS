import { Link } from 'react-router-dom';

const quickCommands = [
  { prompt: 'What is the current time in Pune?', category: 'Time', lang: 'English' },
  { prompt: 'Mausam kaisa hai aaj?', category: 'Weather', lang: 'Hinglish' },
  { prompt: 'Show me movie recommendations for tonight', category: 'Media', lang: 'English' },
  { prompt: 'Namaste JARVIS, aap kya kar sakte hain?', category: 'General', lang: 'Hindi' },
];

const capabilities = [
  { title: 'Bilingual Synthesis', text: 'Fluidly converse in English, Hindi, or conversational Hinglish with real-time inflection.' },
  { title: 'Adaptive Telemetry', text: 'Displays contextual visual cards with weather radars, system logs, and entertainment digests.' },
  { title: 'Continuous Loop', text: 'Engage hands-free with automatic speech turn-taking and speaker echo prevention.' },
  { title: 'Privacy Sandboxing', text: 'All voice synthesis operates locally or via secured backend proxies without client credential leaks.' },
];

export default function Sections({ isLoggedIn = false, onSelectPrompt }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-20 font-sans border-t border-[#292929] bg-[#080808]">
      
      {/* Quick Start Commands */}
      <div className="mb-20">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#F5F5F5]">
            Quick Directives
          </h2>
        </div>
        <p className="text-xs text-[#A3A3A3] mb-6 pl-3.5">
          Select or speak any prompt to test multilingual capability and card generation.
        </p>

        {/* [STABILITY-FIX]: Make Quick Directives cards interactive buttons that open JARVIS and send the chosen prompt */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickCommands.map((cmd, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectPrompt?.(cmd.prompt)}
              className="text-left p-3.5 rounded-xl bg-[#141414] border border-[#292929] hover:border-[#E5484D]/50 hover:bg-[#181818] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between text-[10px] text-[#737373] mb-1.5">
                <span className="uppercase font-mono group-hover:text-[#E5484D] transition-colors">{cmd.category}</span>
                <span className="text-[#A3A3A3]">{cmd.lang}</span>
              </div>
              <p className="text-xs text-[#F5F5F5] font-medium leading-relaxed">
                "{cmd.prompt}"
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Assistant Capabilities */}
      <div className="mb-20">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#F5F5F5]">
            System Specifications
          </h2>
        </div>
        <p className="text-xs text-[#A3A3A3] mb-6 pl-3.5">
          Core engineering architecture supporting this JARVIS deployment.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          {capabilities.map((cap, i) => (
            <div
              key={i}
              className="h-full rounded-xl border border-[#292929] bg-[#141414] p-5"
            >
              <h3 className="mb-1 text-sm font-semibold text-[#F5F5F5]">{cap.title}</h3>
              <p className="text-xs text-[#A3A3A3] leading-relaxed">{cap.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Guest Invitation or Authenticated Status */}
      {!isLoggedIn ? (
        <div className="p-6 rounded-xl bg-[#141414] border border-[#292929] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F5F5F5]">Connect Neural Records</h3>
            <p className="text-xs text-[#A3A3A3] mt-1">
              Guest conversations remain local to this browser session. Create an account to permanently sync dialogues.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/Login"
              className="px-3.5 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5] rounded-lg transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/Signup"
              className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg transition-colors shadow-sm"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#101010] border border-[#292929] flex items-center justify-between text-xs text-[#737373]">
          <span>Synchronized Session: Authorized User</span>
          <Link to="/History" className="text-[#A3A3A3] hover:text-[#F5F5F5] underline underline-offset-4">
            View All Saved History
          </Link>
        </div>
      )}
    </div>
  );
}
