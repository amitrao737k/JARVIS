import { useState, useEffect, useRef } from 'react';
import AdaptiveMediaFrame from './AdaptiveMediaFrame';
import RichMessageRenderer from './RichMessageRenderer';
import { getExecutionModeBadgeClass } from '../constants/executionModeStyles';
import { downloadCodeOrNote, downloadCalendarIcs, shareContent } from '../services/clientActionService';

// [LIVE-ENGINE]: Rich spatial card renderer displaying real TMDB/Wikipedia/Openverse/Pixabay images prominently at the top of every card
// [CARD-READER]: Uses dual-layer zero-crop AdaptiveMediaFrame so portraits, movie posters, and game covers fit cleanly without cutting faces or logos
// [JARVIS-V2-COCKPIT]: Supports variant="holo" for translucent cyan Iron Man cockpit cards
export default function AdaptiveResultCard({
  card,
  onSelect,
  onFollowUp,
  isSelected = false,
  variant = 'solid',
  compactActionBar = false,
}) {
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
    const copyPayload = card.codePreview || card.text;
    if (copyPayload) {
      navigator.clipboard?.writeText(copyPayload).catch(() => {});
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

    // 5b. [JARVIS-V2-AGENT]: HOST DEVICE / CLIENT ACTION EXECUTION CARD
    // [JARVIS-V2-FINAL-DEPLOY]: Uses RichMessageRenderer & highlights SECURITY LIMIT blocks in rose-amber contrast
    if (category.includes('device_action') || category.includes('client_action')) {
      const modeLabel = card.executionMode || 'ZERO-API LOCAL';
      const codeBlock = card.codePreview || '';
      const isClient = category.includes('client_action');
      const isSecurityLimit = String(card.metrics || '').toUpperCase().includes('SECURITY LIMIT');

      return (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span
              className={`text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded border ${
                isSecurityLimit
                  ? 'text-rose-200 bg-rose-500/20 border-rose-400/45'
                  : 'text-amber-300 bg-amber-400/10 border-amber-400/30'
              }`}
            >
              {isSecurityLimit ? 'SECURITY GUARDRAIL' : isClient ? card.tag || 'CLIENT ACTION' : 'HOST ACTION'}
            </span>
            <span
              className={`text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border ${getExecutionModeBadgeClass(
                modeLabel
              )}`}
            >
              {modeLabel}
            </span>
          </div>

          <div>
            <h4 className="font-display text-xs sm:text-sm font-semibold text-[#F5F5F5] leading-snug">
              {card.title}
            </h4>
            {card.subtitle && (
              <p className="text-[11px] text-[#A3A3A3] mt-0.5 truncate">{card.subtitle}</p>
            )}
          </div>

          <div className="text-xs text-[#CCCCCC] leading-relaxed line-clamp-4">
            <RichMessageRenderer content={card.text} compact />
          </div>

          {codeBlock && (
            <div className="rounded-lg border border-[#292929] bg-[#0a0a0a] overflow-hidden">
              <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[#242424] bg-[#101010]">
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/80">
                  {card.language || card.toolName || 'output'}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="text-[10px] font-mono text-[#A3A3A3] hover:text-white px-2 py-0.5 rounded border border-[#292929] bg-[#141414] hover:bg-[#1f1f1f] transition-colors"
                >
                  {copied ? '✓ Copied' : 'Copy Code'}
                </button>
              </div>
              <pre className="p-2.5 text-[11px] font-mono text-[#D4D4D4] overflow-x-auto max-h-36 jarvis-scroll leading-relaxed">
                <code>{codeBlock}</code>
              </pre>
            </div>
          )}

          {card.metrics && (
            <div
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-mono ${
                isSecurityLimit
                  ? 'bg-rose-950/50 border-rose-400/35 text-rose-200'
                  : 'bg-[#101010] border-[#292929] text-[#A3A3A3]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isSecurityLimit ? 'bg-rose-400 animate-pulse' : 'bg-emerald-400'
                }`}
              />
              <span>{card.metrics}</span>
            </div>
          )}
        </div>
      );
    }

    // 6. DEFAULT / TIP / GENERAL INSIGHT
    return (
      <div className="space-y-1.5">
        {renderTopMediaBanner()}
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase font-mono font-semibold text-amber-300 tracking-wider">
            {card.tag || 'Insight'}
          </span>
          {card.metrics && (
            <span className="text-[10px] font-mono text-cyan-300/80">{card.metrics}</span>
          )}
        </div>
        <h4 className="font-display text-xs sm:text-sm font-semibold text-[#F5F5F5]">{card.title}</h4>
        {card.subtitle && (
          <p className="text-[11px] text-[#A3A3A3]">{card.subtitle}</p>
        )}
        <div className="text-xs text-[#CCCCCC] leading-relaxed line-clamp-4">
          <RichMessageRenderer content={card.text} compact />
        </div>
      </div>
    );
  };

  const surfaceClass =
    variant === 'holo'
      ? `bg-transparent border-transparent shadow-none p-0`
      : `border p-3.5 sm:p-4 bg-[#141414] hover:bg-[#171717] shadow-sm ${
          isSelected
            ? 'border-[#E5484D] ring-1 ring-[#E5484D]/30 shadow-[0_0_15px_rgba(229,72,77,0.15)]'
            : 'border-[#292929] hover:border-[#383838]'
        }`;

  return (
    <div
      onClick={() => onSelect?.(card)}
      className={`group relative w-full rounded-xl transition-all duration-200 cursor-pointer ${surfaceClass}`}
    >
      {renderCardBody()}

      {/* Card Action Strip */}
      <div
        className={`mt-2.5 pt-2 flex items-center justify-between gap-2 text-[11px] ${
          variant === 'holo' ? 'border-t border-amber-400/15' : 'border-t border-[#242424]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleAskFollowUp}
            className={`font-medium transition-colors inline-flex items-center gap-1 text-[11px] ${
              variant === 'holo'
                ? 'text-amber-200/90 hover:text-amber-300'
                : 'text-[#A3A3A3] hover:text-[#E5484D]'
            }`}
            title="Ask JARVIS about this card"
          >
            <span>{compactActionBar ? 'Follow-up' : 'Ask follow-up'}</span>
            <span>→</span>
          </button>

          {/* [JARVIS-V2-FINAL]: Universal cross-device browser quick actions (Download code/note, .ics calendar, or Share) */}
          {(card.codePreview || card.filename) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                downloadCodeOrNote({
                  filename: card.filename || 'jarvis-note.md',
                  content: card.codePreview || card.text || '',
                });
              }}
              className="text-[10px] font-mono text-sky-300/80 hover:text-sky-200 transition-colors"
              title="Download to device"
            >
              Save ↓
            </button>
          )}
          {category.includes('calendar') && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                downloadCalendarIcs({ title: card.title, details: card.text });
              }}
              className="text-[10px] font-mono text-amber-300/85 hover:text-amber-200 transition-colors"
              title="Download .ics calendar invite"
            >
              .ics ↓
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              shareContent({ title: card.title, text: card.text, url: card.url });
            }}
            className="text-[10px] font-mono text-slate-400 hover:text-slate-200 transition-colors"
            title="Share card"
          >
            Share
          </button>
        </div>

        {card.url ? (
          <a
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[10px] text-[#A3A3A3] hover:text-white underline underline-offset-2 shrink-0"
          >
            Source ↗
          </a>
        ) : (
          <span className="text-[10px] text-[#A3A3A3] group-hover:text-white transition-colors shrink-0">
            Reader ↗
          </span>
        )}
      </div>
    </div>
  );
}
