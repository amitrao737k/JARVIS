import { useState, useEffect, useRef } from 'react';
import AdaptiveMediaFrame from './AdaptiveMediaFrame';

// [LIVE-ENGINE]: Rich spatial card renderer displaying real TMDB/Wikipedia/Openverse/Pixabay images prominently at the top of every card
// [CARD-READER]: Uses dual-layer zero-crop AdaptiveMediaFrame so portraits, movie posters, and game covers fit cleanly without cutting faces or logos
export default function AdaptiveResultCard({ card, onSelect, onFollowUp, isSelected = false }) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (!card) return null;

  const category = (card.category || card.tag || 'general').toLowerCase();
  const isCinema =
    category.includes('movie') ||
    category.includes('cinema') ||
    category.includes('media') ||
    category.includes('tv');

  const handleCopy = (e) => {
    e.stopPropagation();
    if (card.text) {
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

  // [CARD-READER]: Dual-layer adaptive thumbnail banner (zero face/poster cropping)
  const renderTopMediaBanner = () => {
    if (isCinema) {
      const ratingBadge = card.rating ? `★ ${card.rating}` : null;
      const yearBadge = card.releaseYear || null;

      return (
        <AdaptiveMediaFrame
          key={card.imageUrl || card.title}
          imageUrl={card.imageUrl}
          alt={card.title}
          className="relative h-44 w-full overflow-hidden rounded-xl bg-black/40 border border-white/10 mb-3"
          gradientOverlayClass="bg-gradient-to-t from-black/80 via-black/15 to-black/10"
          fallbackContent={
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-amber-950/50 via-purple-950/40 to-[#101010] text-amber-400/80">
              <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
              </svg>
              <span className="text-[11px] font-mono tracking-wider uppercase opacity-90">Cinema Selection</span>
            </div>
          }
        >
          {/* Rating & Release Year Overlay Badges */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-black/75 text-white border border-white/15 backdrop-blur-sm">
              {card.tag || 'Cinema'}
            </span>
            <div className="flex items-center gap-1.5">
              {ratingBadge && (
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/25 text-amber-200 border border-amber-400/40 backdrop-blur-sm">
                  {ratingBadge}
                </span>
              )}
              {yearBadge && (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-black/75 text-white border border-white/15 backdrop-blur-sm">
                  {yearBadge}
                </span>
              )}
              {!ratingBadge && !yearBadge && card.metrics && (
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-black/75 text-amber-200 border border-amber-500/40 backdrop-blur-sm">
                  {card.metrics}
                </span>
              )}
            </div>
          </div>
        </AdaptiveMediaFrame>
      );
    }

    if (!card.imageUrl) return null;

    return (
      <AdaptiveMediaFrame
        key={card.imageUrl || card.title}
        imageUrl={card.imageUrl}
        alt={card.title}
        className="relative h-44 w-full overflow-hidden rounded-xl bg-black/40 border border-white/10 mb-3"
        gradientOverlayClass="bg-gradient-to-t from-black/55 via-transparent to-black/10"
        fallbackContent={
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#E5484D]/15 via-[#18181f] to-[#101014] text-[10px] font-mono uppercase tracking-widest text-[#A3A3A3]">
            {card.tag || 'Visual Telemetry'}
          </div>
        }
      />
    );
  };

  const renderCardBody = () => {
    // 1. WEATHER TELEMETRY
    if (category.includes('weather')) {
      return (
        <div className="space-y-3">
          {renderTopMediaBanner()}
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

          <p className="text-xs text-[#CCCCCC] leading-relaxed line-clamp-3">
            {card.text}
          </p>
        </div>
      );
    }

    // 2. CLOCK / TIME TELEMETRY
    if (category.includes('clock') || category.includes('time')) {
      return (
        <div className="space-y-2">
          {renderTopMediaBanner()}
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

    // 3. NEWS, WEB SOURCES & SEARCH FEEDS
    if (
      category.includes('web_source') ||
      category.includes('web') ||
      category.includes('news') ||
      category.includes('search') ||
      category.includes('tech') ||
      category.includes('world')
    ) {
      return (
        <div className="space-y-2">
          {renderTopMediaBanner()}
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

    // 4. CINEMA & MEDIA
    if (isCinema) {
      return (
        <div className="space-y-2">
          {renderTopMediaBanner()}
          <div>
            <h4 className="text-xs sm:text-sm font-semibold text-[#F5F5F5]">{card.title}</h4>
            {card.subtitle && (
              <p className="text-[11px] text-[#737373] mt-0.5">{card.subtitle}</p>
            )}
            <p className="text-xs text-[#A3A3A3] line-clamp-3 mt-1 leading-relaxed">
              {card.text}
            </p>
          </div>
        </div>
      );
    }

    // 5. CODE & SYSTEM TELEMETRY
    if (category.includes('code') || category.includes('snippet')) {
      return (
        <div className="space-y-2">
          {renderTopMediaBanner()}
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

    // 6. DEFAULT / TIP / GENERAL INSIGHT
    return (
      <div className="space-y-1.5">
        {renderTopMediaBanner()}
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

        {card.url ? (
          <a
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[10px] text-[#737373] hover:text-white underline underline-offset-2"
          >
            Source Link ↗
          </a>
        ) : (
          <span className="text-[10px] text-[#737373] group-hover:text-[#A3A3A3] transition-colors">
            Open Reader ↗
          </span>
        )}
      </div>
    </div>
  );
}
