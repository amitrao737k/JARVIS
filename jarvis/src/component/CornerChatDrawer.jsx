import { useState, useEffect, useRef } from 'react';
import RichMessageRenderer from './RichMessageRenderer';

const MEMORY_CATEGORY_STYLES = {
  preference: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
  project: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200',
  stack: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
  personal_note: 'border-violet-400/30 bg-violet-400/10 text-violet-200',
};

// [JARVIS-V2-FINAL-DEPLOY]: Execution-tier badge styles (LOCAL 0ms emerald, MEMORY violet, GEMINI cyan)
function resolveTierBadge(msg = {}) {
  const tierRaw = String(msg.tier || msg.executionMode || 'GEMINI').toUpperCase();
  if (tierRaw.includes('LOCAL') || tierRaw.includes('CLIENT') || tierRaw.includes('ZERO-API')) {
    return {
      label: 'LOCAL 0ms',
      cls: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
    };
  }
  if (tierRaw.includes('MEMORY')) {
    return {
      label: 'MEMORY',
      cls: 'border-violet-400/35 bg-violet-500/15 text-violet-300',
    };
  }
  return {
    label: 'GEMINI',
    cls: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300',
  };
}

// [JARVIS-V2-FINAL]: Bottom-right HISTORY Corner Tab & Searchable Glass Drawer with TEXT: EN/HI Toggle
// [JARVIS-V2-MEMORY-EDGE]: Adds inspectable HISTORY | MEMORY tab with grouped facts, category badges, inline "+ Add Fact", Delete (×), and Clear All
// [JARVIS-V2-FINAL-DEPLOY]: Holographic obsidian glass, Arc-Reactor Amber-Gold + Cyan accents, execution-tier badges, and RichMessageRenderer markdown
export default function CornerChatDrawer({
  messages = [],
  streamingReply = '',
  streamingTier = 'GEMINI',
  unreadCount = 0,
  busy = false,
  textLang = 'en',
  onToggleTextLang,
  isOpen = false,
  onToggleOpen,
  onSendMessage,
  onInputInterrupt,
  onNewChat,
  onExitAiMode,
  memories = [],
  sessionSummary = '',
  activeArtifact = null,
  onAddMemory,
  onDeleteMemory,
  onClearMemories,
  theme = 'dark',
}) {
  const [activeTab, setActiveTab] = useState('history'); // 'history' | 'memory'
  const [draft, setDraft] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [newFactText, setNewFactText] = useState('');
  const [newFactCategory, setNewFactCategory] = useState('preference');
  const [memoryNotice, setMemoryNotice] = useState('');
  const drawerRef = useRef(null);
  const listRef = useRef(null);
  const isLight = theme === 'light';

  useEffect(() => {
    if (listRef.current && isOpen && activeTab === 'history') {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, streamingReply, isOpen, activeTab]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointerDown = (e) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target)) {
        onToggleOpen?.(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen, onToggleOpen]);

  const submitDraft = () => {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft('');
    onSendMessage?.(text);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitDraft();
  };

  const handleAddFactSubmit = (e) => {
    e.preventDefault();
    const trimmed = newFactText.trim();
    if (!trimmed) return;
    const res = onAddMemory?.({ category: newFactCategory, fact: trimmed });
    if (res?.blocked || !res?.ok) {
      setMemoryNotice(res?.error || 'Could not save memory.');
    } else if (res?.redacted) {
      setMemoryNotice('Saved with sensitive credentials automatically redacted.');
      setNewFactText('');
    } else {
      setMemoryNotice('');
      setNewFactText('');
    }
  };

  const filteredMessages = searchTerm.trim()
    ? messages.filter((m) =>
        String(m.text || '').toLowerCase().includes(searchTerm.trim().toLowerCase())
      )
    : messages;

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => onToggleOpen?.(true)}
        aria-label="Open conversation history drawer"
        className={`pointer-events-auto rounded-2xl px-3.5 py-2 flex items-center gap-2 text-xs tracking-wider backdrop-blur-2xl border transition-all cursor-pointer ${
          isLight
            ? 'bg-white/75 border-amber-500/30 text-neutral-900 hover:border-amber-500/60 shadow-lg'
            : 'bg-[#060913]/65 border-amber-400/25 text-slate-100 hover:border-cyan-400/45 shadow-[0_0_28px_rgba(245,158,11,0.12),inset_0_1px_0_rgba(125,211,252,0.16)]'
        }`}
      >
        <svg className="w-3.5 h-3.5 text-amber-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.75}
            d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
          />
        </svg>
        <span className="font-mono text-[11px] uppercase">HISTORY</span>
        <span className="px-1.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[10px] font-mono leading-none">
          {messages.length}
        </span>
        {unreadCount > 0 && (
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
        )}
      </button>
    );
  }

  return (
    <section
      ref={drawerRef}
      aria-label="JARVIS History & Memory Drawer"
      className={`pointer-events-auto relative w-[385px] max-w-[94vw] h-[70vh] rounded-2xl flex flex-col overflow-hidden backdrop-blur-2xl border animate-fade-in ${
        isLight
          ? 'bg-white/90 border-amber-500/35 text-neutral-900 shadow-2xl'
          : 'bg-[#060913]/75 border-amber-400/25 text-slate-100 shadow-[0_0_40px_rgba(245,158,11,0.12),inset_0_1px_0_rgba(125,211,252,0.18)]'
      }`}
    >
      {/* Top ambient prismatic gradient wash */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-amber-500/10 via-cyan-500/5 to-transparent" />

      {/* Drawer Header with Space Grotesk title + HISTORY | MEMORY Switcher */}
      <div className="relative z-10 px-4 py-3 border-b border-amber-400/15 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 shadow-[0_0_10px_rgba(251,191,36,0.7)] shrink-0" />
            <span className="font-display text-xs font-semibold tracking-[0.2em] uppercase bg-gradient-to-r from-amber-300 via-slate-100 to-cyan-300 bg-clip-text text-transparent">
              J.A.R.V.I.S.
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleTextLang}
              title="Toggle on-screen text language (English / Hindi)"
              className="px-2 py-1 rounded-lg border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/20 text-[10px] font-mono uppercase text-cyan-200 transition-colors cursor-pointer"
            >
              TEXT: {textLang === 'hi' ? 'HI' : 'EN'}
            </button>
            <button
              type="button"
              onClick={onNewChat}
              className="px-2 py-1 rounded-lg border border-amber-400/25 bg-amber-400/10 hover:bg-amber-400/20 text-[10px] font-mono uppercase text-amber-200 transition-colors cursor-pointer"
            >
              New
            </button>
            <button
              type="button"
              onClick={onExitAiMode}
              className="px-2 py-1 rounded-lg border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 text-[10px] font-mono uppercase text-rose-200 transition-colors cursor-pointer"
            >
              Exit
            </button>
            <button
              type="button"
              onClick={() => onToggleOpen?.(false)}
              aria-label="Minimize drawer"
              className="w-6 h-6 rounded-lg border border-white/15 bg-black/25 hover:bg-white/10 text-slate-300 hover:text-white text-xs flex items-center justify-center transition-colors cursor-pointer"
            >
              —
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-amber-400/20 bg-[#040710]/70 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-gradient-to-r from-amber-500/25 to-cyan-500/20 text-amber-200 border border-amber-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              HISTORY ({messages.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('memory')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'memory'
                  ? 'bg-gradient-to-r from-violet-500/25 to-cyan-500/20 text-violet-200 border border-violet-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              MEMORY ({memories.length})
            </button>
          </div>

          {activeTab === 'history' && (
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search log..."
              className={`flex-1 min-w-0 rounded-xl px-2.5 py-1 text-[11px] border outline-none transition-colors ${
                isLight
                  ? 'bg-white/85 border-neutral-300 text-neutral-900 placeholder-neutral-500 focus:border-amber-500'
                  : 'bg-[#040710]/65 border-cyan-400/20 text-slate-100 placeholder-slate-400/60 focus:border-amber-400/45'
              }`}
            />
          )}
        </div>
      </div>

      {/* Tab Body */}
      {activeTab === 'history' ? (
        <>
          <div ref={listRef} className="relative z-10 flex-1 overflow-y-auto px-3.5 py-3 space-y-3 jarvis-scroll">
            {filteredMessages.length === 0 ? (
              <p className="text-center text-xs text-slate-400/70 py-8">No matching messages.</p>
            ) : (
              filteredMessages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const tier = resolveTierBadge(msg);

                if (isUser) {
                  return (
                    <div
                      key={msg.id || `u-${idx}`}
                      className="flex justify-end"
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2.5 text-xs leading-relaxed border ${
                          isLight
                            ? 'bg-amber-500/15 border-amber-500/35 text-neutral-900'
                            : 'bg-gradient-to-br from-amber-500/20 to-orange-500/10 border-amber-400/30 text-amber-50 shadow-[0_4px_18px_rgba(245,158,11,0.08)]'
                        }`}
                      >
                        <RichMessageRenderer content={msg.text} compact theme={theme} />
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id || `j-${idx}`}
                    className="flex justify-start"
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 border border-l-2 ${
                        isLight
                          ? 'bg-neutral-100/95 border-cyan-600/25 border-l-cyan-600 text-neutral-900'
                          : 'bg-gradient-to-br from-slate-900/80 via-[#0a1222]/85 to-cyan-950/30 border-cyan-400/25 border-l-cyan-400/80 text-slate-100 shadow-[0_6px_22px_rgba(6,182,212,0.08)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-cyan-400/15">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-cyan-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.85)]" />
                          J.A.R.V.I.S.
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md border text-[9px] font-mono uppercase tracking-wider ${tier.cls}`}
                        >
                          {tier.label}
                        </span>
                      </div>
                      <RichMessageRenderer content={msg.text} compact theme={theme} />
                    </div>
                  </div>
                );
              })
            )}

            {streamingReply && (
              <div className="flex justify-start">
                <div
                  className={`max-w-[92%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 border border-l-2 ${
                    isLight
                      ? 'bg-neutral-100/95 border-amber-500/40 border-l-amber-500 text-neutral-900'
                      : 'bg-gradient-to-br from-slate-900/85 via-[#0a1222]/90 to-cyan-950/35 border-amber-400/35 border-l-amber-400 text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-amber-400/15">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-semibold tracking-wider text-amber-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                      J.A.R.V.I.S.
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md border text-[9px] font-mono uppercase tracking-wider ${
                        resolveTierBadge({ tier: streamingTier }).cls
                      }`}
                    >
                      {resolveTierBadge({ tier: streamingTier }).label}
                    </span>
                  </div>
                  <RichMessageRenderer content={streamingReply} compact theme={theme} />
                  <span className="inline-block w-1.5 h-3.5 mt-1 bg-cyan-400 animate-pulse align-middle" />
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="relative z-10 p-3 border-t border-amber-400/15 flex items-end gap-2 bg-[#040710]/65"
          >
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                onInputInterrupt?.();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submitDraft();
                }
              }}
              placeholder={
                textLang === 'hi'
                  ? 'कमांड या सवाल लिखें (Enter भेजने के लिए)...'
                  : 'Ask anything or issue device command (Enter to send)...'
              }
              className={`flex-1 resize-none rounded-xl px-3 py-2 text-xs font-sans border outline-none transition-all ${
                isLight
                  ? 'bg-white/90 border-neutral-300 text-neutral-900 placeholder-neutral-500 focus:border-amber-500'
                  : 'bg-[#070b14]/80 border-cyan-400/25 text-slate-100 placeholder-slate-400/60 focus:border-amber-400/55 focus:ring-1 focus:ring-amber-400/30'
              }`}
            />
            <button
              type="submit"
              disabled={!draft.trim() || busy}
              className="px-3 py-2 rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-500/25 to-cyan-500/15 hover:from-amber-500/35 hover:to-cyan-500/25 disabled:opacity-35 text-amber-200 font-mono text-xs transition-all shrink-0 cursor-pointer"
            >
              ↵
            </button>
          </form>
        </>
      ) : (
        <div className="relative z-10 flex-1 overflow-y-auto px-4 py-3 space-y-3 jarvis-scroll">
          {/* Inline + Add Fact Form */}
          <form onSubmit={handleAddFactSubmit} className="space-y-2 pb-2 border-b border-amber-400/15">
            <div className="flex items-center gap-1.5">
              <select
                value={newFactCategory}
                onChange={(e) => setNewFactCategory(e.target.value)}
                aria-label="Memory category"
                className="rounded-xl border border-violet-400/25 bg-[#05080f]/80 px-2 py-1.5 text-[10px] font-mono text-violet-200 focus:outline-none"
              >
                <option value="preference">preference</option>
                <option value="stack">stack</option>
                <option value="project">project</option>
                <option value="personal_note">note</option>
              </select>
              <input
                type="text"
                value={newFactText}
                onChange={(e) => setNewFactText(e.target.value)}
                placeholder="+ Add Fact (e.g. I prefer TypeScript)"
                className={`flex-1 rounded-xl px-2.5 py-1.5 text-[11px] border outline-none ${
                  isLight
                    ? 'bg-white/85 border-neutral-300 text-neutral-900'
                    : 'bg-[#05080f]/75 border-cyan-400/20 text-slate-100 placeholder-slate-400/60 focus:border-amber-400/45'
                }`}
              />
              <button
                type="submit"
                disabled={!newFactText.trim()}
                className="px-2.5 py-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 hover:bg-violet-500/25 disabled:opacity-35 text-[10px] font-mono text-violet-200 cursor-pointer shrink-0"
              >
                + Add
              </button>
            </div>
            {memoryNotice && (
              <p className="text-[10px] font-mono text-rose-300">{memoryNotice}</p>
            )}
          </form>

          {/* Active Artifact & Rolling Summary Status */}
          {(activeArtifact?.filename || sessionSummary) && (
            <div className="space-y-2 rounded-xl border border-cyan-400/20 bg-[#05080f]/55 p-2.5 text-[11px]">
              {activeArtifact?.filename && (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-cyan-300 truncate">
                    Active Artifact: {activeArtifact.filename} ({activeArtifact.language})
                  </span>
                </div>
              )}
              {sessionSummary && (
                <div className="text-[10px] text-slate-300/90 whitespace-pre-line leading-relaxed">
                  {sessionSummary}
                </div>
              )}
            </div>
          )}

          {/* Persistent User Profile Facts */}
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              Saved Profile Facts ({memories.length})
            </span>
            {memories.length > 0 && (
              <button
                type="button"
                onClick={onClearMemories}
                className="text-[10px] font-mono text-rose-300/80 hover:text-rose-200 transition-colors cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>

          {memories.length === 0 ? (
            <p className="text-xs text-slate-400/75 leading-relaxed py-4">
              No saved facts yet. Say &ldquo;Remember that I use FastAPI&rdquo; or add a fact above.
            </p>
          ) : (
            <div className="space-y-2">
              {memories.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-amber-400/15 bg-[#05080f]/55 p-2.5"
                >
                  <div className="space-y-1 min-w-0">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-mono uppercase border ${
                        MEMORY_CATEGORY_STYLES[item.category] || MEMORY_CATEGORY_STYLES.personal_note
                      }`}
                    >
                      {item.category || 'note'}
                    </span>
                    <p className="text-xs text-slate-200 leading-snug break-words">{item.fact}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteMemory?.(item.id)}
                    aria-label="Delete memory"
                    className="w-6 h-6 rounded-lg border border-white/10 hover:border-rose-400/40 hover:bg-rose-500/15 text-slate-400 hover:text-rose-200 text-xs flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
