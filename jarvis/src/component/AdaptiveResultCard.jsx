import { useState, useEffect, useRef } from 'react';

// [UPGRADE-2]: Refined dark-mode card component with category-specific tints, interactive copy actions, follow-up triggers, and robust visual fallbacks.
export default function AdaptiveResultCard({ card, onSelect, onFollowUp, isSelected = false }) {
  const [copied, setCopied] = useState(false);
  // [STABILITY-FIX]: Track image load failures so failed external URLs fall back cleanly to the SVG banner
  const [imgError, setImgError] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (!card) return null;

  const category = (card.category || card.tag || 'general').toLowerCase();

  const handleCopy = (e) => {
    e.stopPropagation();
    if (card.text) {
      // [STABILITY-FIX]: Guard clipboard promise and clean up timeout ref
      navigator.clipboard?.writeText(card.text).catch(() => {});
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleAskFollowUp = (e) => {
    e.stopPropagation();
    onFollowUp?.(`Tell me more about ${card.title}`);
  };

  // [UPGRADE-2]: Category-specific renderers with dark obsidian styling (#141414) and accent tints
  const renderCardBody = () => {
    // 1. WEATHER TELEMETRY
    if (category.includes('weather')) {
      return (
        <div className="space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] uppercase font-mono tracking-wider text-sky-400">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                {card.tag || 'Weather Radar'}
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-[#F5F5F5] mt-0.5 tracking-tight">
                {card.metrics || card.title}
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-0.5">
                {card.subtitle || card.title}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
              </svg>
            </div>
          </div>

          <p className="text-xs text-[#CCCCCC] leading-relaxed line-clamp-2">
            {card.text}
          </p>
        </div>
      );
    }

    // [STABILITY-FIX]: Restored dedicated Clock / Time telemetry renderer
    if (category.includes('clock') || category.includes('time')) {
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xl sm:text-2xl font-mono text-[#F5F5F5]">{card.title}</span>
            <span className="text-[10px] uppercase tracking-wider text-[#E5484D] bg-[#2A1415] border border-[#5A2326] px-2 py-0.5 rounded">
              {card.metrics || 'Time Sync'}
            </span>
          </div>
          {card.subtitle && <p className="text-[11px] text-[#737373]">{card.subtitle}</p>}
          <p className="text-xs text-[#A3A3A3] leading-relaxed">{card.text}</p>
        </div>
      );
    }

    // 2. NEWS & SEARCH FEEDS
    if (category.includes('news') || category.includes('search') || category.includes('tech') || category.includes('world')) {
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-mono text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded-full">
              {card.tag || 'Intelligence'}
            </span>
            <span className="text-[10px] text-[#737373]">
              {card.metrics || 'Live Dispatch'}
            </span>
          </div>
          <h4 className="text-xs font-semibold text-[#F5F5F5] leading-snug line-clamp-2">
            {card.title}
          </h4>
          {card.subtitle && (
            <p className="text-[11px] text-[#737373] italic">
              {card.subtitle}
            </p>
          )}
          <p className="text-xs text-[#A3A3A3] line-clamp-3 leading-relaxed">
            {card.text}
          </p>
        </div>
      );
    }

    // 3. CINEMA & MEDIA
    if (category.includes('movie') || category.includes('cinema') || category.includes('media')) {
      const showImage = Boolean(card.imageUrl && !imgError);
      return (
        <div className="space-y-2.5">
          {/* [STABILITY-FIX]: Show SVG banner fallback cleanly whenever imageUrl is missing or errors, plus dark text scrim for loaded images */}
          <div className="relative h-20 w-full overflow-hidden rounded-lg bg-gradient-to-r from-amber-950/40 via-purple-950/30 to-[#101010] border border-white/5 flex items-center justify-between px-4">
            {showImage ? (
              <>
                <img
                  src={card.imageUrl}
                  alt={card.title}
                  className="absolute inset-0 h-full w-full object-cover opacity-70"
                  onError={() => setImgError(true)}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/20" />
              </>
            ) : (
              <div className="flex items-center gap-2 text-amber-400/80">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
                </svg>
                <span className="text-xs font-mono tracking-wider uppercase opacity-90">Cinema Selection</span>
              </div>
            )}
            {card.metrics && (
              <span className="relative z-10 ml-auto px-2 py-0.5 rounded text-[10px] font-semibold bg-black/70 text-amber-300 border border-amber-500/40 backdrop-blur-sm">
                {card.metrics}
              </span>
            )}
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#F5F5F5]">{card.title}</h4>
            <p className="text-xs text-[#A3A3A3] line-clamp-2 mt-1 leading-relaxed">
              {card.text}
            </p>
          </div>
        </div>
      );
    }

    // 4. CODE & SYSTEM TELEMETRY
    if (category.includes('code') || category.includes('snippet')) {
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
              {card.tag || 'Snippet'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="text-[10px] font-mono text-[#A3A3A3] hover:text-white px-2 py-0.5 rounded border border-[#292929] bg-[#101010] hover:bg-[#181818] transition-colors"
            >
              {copied ? '✓ Copied' : 'Copy'}
            </button>
          </div>

          <h4 className="text-xs font-semibold text-[#F5F5F5] truncate">{card.title}</h4>

          <pre className="p-2.5 bg-[#0a0a0a] border border-[#292929] rounded-lg text-[11px] font-mono text-[#A3A3A3] overflow-x-auto max-h-28 scrollbar-thin">
            <code>{card.text}</code>
          </pre>
        </div>
      );
    }

    // 5. DEFAULT / TIP / INSIGHT
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase font-mono font-semibold text-[#E5484D] tracking-wider">
            {card.tag || 'Insight'}
          </span>
          {card.metrics && (
            <span className="text-[10px] text-[#737373]">{card.metrics}</span>
          )}
        </div>
        <h4 className="text-xs font-semibold text-[#F5F5F5]">{card.title}</h4>
        {card.subtitle && (
          <p className="text-[11px] text-[#A3A3A3]">{card.subtitle}</p>
        )}
        <p className="text-xs text-[#CCCCCC] leading-relaxed line-clamp-3">
          {card.text}
        </p>
      </div>
    );
  };

  return (
    <div
      onClick={() => onSelect?.(card)}
      className={`group relative w-full rounded-xl border p-3.5 sm:p-4 bg-[#141414] hover:bg-[#171717] transition-all duration-200 cursor-pointer shadow-sm ${
        isSelected
          ? 'border-[#E5484D] ring-1 ring-[#E5484D]/30 shadow-[0_0_15px_rgba(229,72,77,0.15)]'
          : 'border-[#292929] hover:border-[#383838]'
      }`}
    >
      {renderCardBody()}

      {/* Card Action Strip */}
      <div className="mt-3 pt-2.5 border-t border-[#242424] flex items-center justify-between text-[11px]">
        <button
          type="button"
          onClick={handleAskFollowUp}
          className="text-[#A3A3A3] hover:text-[#E5484D] font-medium transition-colors inline-flex items-center gap-1 text-[11px]"
          title="Ask JARVIS about this card"
        >
          <span>Ask follow-up</span>
          <span>→</span>
        </button>

        {card.url && (
          <a
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[10px] text-[#737373] hover:text-white underline underline-offset-2"
          >
            Source Link ↗
          </a>
        )}
      </div>
    </div>
  );
}
