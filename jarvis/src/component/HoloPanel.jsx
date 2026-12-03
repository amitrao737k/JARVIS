import { useEffect, useRef, useState } from 'react';
import AdaptiveResultCard from './AdaptiveResultCard';
import AdaptiveMediaFrame from './AdaptiveMediaFrame';
import RichMessageRenderer from './RichMessageRenderer';
import { getExecutionModeBadgeClass } from '../constants/executionModeStyles';

function getHostname(url = '') {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return 'web';
  }
}

// [FINAL-HUD]: Non-overlapping Left & Right Peripheral Spatial HUD Wings
// [CARD-READER]: Rich Intelligence Modal featuring full dual-layer hero photo, multi-paragraph article, and clickable live search sources
// [JARVIS-V2-COCKPIT]: Supports controlled modal mode (showWings=false, externalExpandedCard, onCloseExternal) for SpatialCardDeck
export default function HoloPanel({
  panels = [],
  onFollowUp,
  showWings = true,
  externalExpandedCard = null,
  onCloseExternal,
}) {
  const [selectedTag, setSelectedTag] = useState('ALL');
  const [expandedCard, setExpandedCard] = useState(null);
  const [modalCopied, setModalCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const visibleCap = Array.isArray(panels) ? panels.slice(0, 6) : [];
  const activeExpandedCard = externalExpandedCard
    ? externalExpandedCard
    : expandedCard
    ? visibleCap.find((p) => (p.id && p.id === expandedCard.id) || p.title === expandedCard.title) || null
    : null;

  const closeModal = () => {
    setExpandedCard(null);
    onCloseExternal?.();
  };

  useEffect(() => {
    if (!activeExpandedCard) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setExpandedCard(null);
        onCloseExternal?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeExpandedCard, onCloseExternal]);

  if ((!panels || panels.length === 0) && !activeExpandedCard) return null;

  const tags = ['ALL', ...new Set(visibleCap.map((p) => p.tag).filter(Boolean))];
  const activeTag = tags.some((t) => t.toUpperCase() === selectedTag.toUpperCase())
    ? selectedTag
    : 'ALL';

  const filteredPanels =
    activeTag === 'ALL'
      ? visibleCap
      : visibleCap.filter((p) => (p.tag || '').toUpperCase() === activeTag.toUpperCase());

  // [FINAL-HUD]: Distribute cards evenly across left and right perimeter wings (0,2,4 -> Left; 1,3,5 -> Right)
  const leftCards = filteredPanels.filter((_, idx) => idx % 2 === 0);
  const rightCards = filteredPanels.filter((_, idx) => idx % 2 === 1);

  const handleCardClick = (card) => {
    setExpandedCard(card);
  };

  const handleModalFollowUp = () => {
    if (activeExpandedCard) {
      onFollowUp?.(`Tell me more about ${activeExpandedCard.title}`);
      closeModal();
    }
  };

  // [JARVIS-V2-AGENT]: Copy codePreview or article payload directly from the expanded card modal
  const handleModalCopyCode = () => {
    const payload = activeExpandedCard?.codePreview || activeExpandedCard?.text;
    if (!payload) return;
    navigator.clipboard?.writeText(payload).catch(() => {});
    setModalCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setModalCopied(false), 2000);
  };

  const renderFilterRibbon = () => (
    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#292929]">
      <span className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#A3A3A3]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D] animate-pulse" />
        Spatial HUD ({filteredPanels.length})
      </span>
      {tags.length > 2 && (
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider transition-colors shrink-0 ${
                activeTag === tag
                  ? 'bg-[#E5484D] text-white font-semibold'
                  : 'bg-[#101010] text-[#737373] hover:text-[#F5F5F5] border border-[#292929]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  // [CARD-READER]: Prepare article paragraphs, search sources, and Google Search fallback link for the expanded modal
  const modalImageUrl = activeExpandedCard?.backdropUrl && activeExpandedCard?.category?.includes('movie')
    ? activeExpandedCard.imageUrl || activeExpandedCard.backdropUrl
    : activeExpandedCard?.imageUrl || activeExpandedCard?.backdropUrl || null;

  const modalArticleText = activeExpandedCard?.article || activeExpandedCard?.text || '';
  const modalParagraphs = modalArticleText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const modalSources = (() => {
    if (!activeExpandedCard) return [];
    if (Array.isArray(activeExpandedCard.sources) && activeExpandedCard.sources.length > 0) {
      return activeExpandedCard.sources;
    }
    if (activeExpandedCard.url) {
      return [
        {
          title: activeExpandedCard.title || 'Primary Source',
          url: activeExpandedCard.url,
          snippet: activeExpandedCard.subtitle || activeExpandedCard.text || '',
          sourceDomain: getHostname(activeExpandedCard.url),
        },
      ];
    }
    return [];
  })();

  const googleSearchHref = activeExpandedCard
    ? activeExpandedCard.googleSearchUrl ||
      `https://www.google.com/search?q=${encodeURIComponent(activeExpandedCard.title || 'JARVIS research')}`
    : '#';

  return (
    <>
      {/* [FINAL-HUD]: Desktop Left Wing (never overlaps center 3D centerpiece or bottom dock) */}
      {showWings && leftCards.length > 0 && (
        <aside className="fixed top-28 left-5 bottom-44 w-72 xl:w-88 z-20 hidden lg:flex flex-col pointer-events-none font-sans">
          <div className="pointer-events-auto flex flex-col max-h-full overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10">
            {renderFilterRibbon()}
            <div className="flex flex-col gap-3">
              {leftCards.map((card, idx) => (
                <div key={card.id || `left-${idx}`} className="holo-in">
                  <AdaptiveResultCard
                    card={card}
                    onSelect={() => handleCardClick(card)}
                    onFollowUp={onFollowUp}
                    isSelected={activeExpandedCard?.id === card.id}
                  />
                </div>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* [FINAL-HUD]: Desktop Right Wing (never overlaps center 3D centerpiece or bottom dock) */}
      {showWings && rightCards.length > 0 && (
        <aside className="fixed top-28 right-5 bottom-44 w-72 xl:w-88 z-20 hidden lg:flex flex-col pointer-events-none font-sans">
          <div className="pointer-events-auto flex flex-col max-h-full overflow-y-auto pl-1 scrollbar-thin scrollbar-thumb-white/10">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#292929] text-[10px] font-mono uppercase tracking-wider text-[#A3A3A3]">
              <span>Telemetry Wing</span>
              <span>{rightCards.length} Active</span>
            </div>
            <div className="flex flex-col gap-3">
              {rightCards.map((card, idx) => (
                <div key={card.id || `right-${idx}`} className="holo-in">
                  <AdaptiveResultCard
                    card={card}
                    onSelect={() => handleCardClick(card)}
                    onFollowUp={onFollowUp}
                    isSelected={activeExpandedCard?.id === card.id}
                  />
                </div>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* [FINAL-HUD]: Mobile / Tablet Horizontal Rail cleanly positioned above the bottom Command Dock */}
      {showWings && (
        <div className="fixed bottom-44 left-4 right-4 z-20 lg:hidden pointer-events-none font-sans">
        <div className="pointer-events-auto rounded-2xl border border-[#292929] bg-[#141414]/80 backdrop-blur-xl p-2.5 shadow-xl">
          {renderFilterRibbon()}
          <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-thin">
            {filteredPanels.map((card, idx) => (
              <div key={card.id || `mob-${idx}`} className="w-72 shrink-0">
                <AdaptiveResultCard
                  card={card}
                  onSelect={() => handleCardClick(card)}
                  onFollowUp={onFollowUp}
                  isSelected={activeExpandedCard?.id === card.id}
                />
              </div>
            ))}
            </div>
          </div>
        </div>
      )}

      {/* [CARD-READER]: Rich Photo + Structured Article + Live Web Search Results Reader Modal */}
      {activeExpandedCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 animate-fade-in"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeExpandedCard.title || 'Card Intelligence Reader'}
            className="relative w-full max-w-3xl max-h-[85vh] overflow-y-auto bg-[#141414]/95 border border-[#292929] backdrop-blur-2xl rounded-3xl shadow-2xl text-left font-sans scrollbar-thin"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 1. Top Hero Image Banner (Dual-Layer Zero-Crop Adaptive Framing) */}
            {modalImageUrl ? (
              <AdaptiveMediaFrame
                key={modalImageUrl}
                imageUrl={modalImageUrl}
                alt={activeExpandedCard.title}
                className="relative h-64 sm:h-72 w-full overflow-hidden rounded-t-3xl bg-black/50 border-b border-[#292929]"
                gradientOverlayClass="bg-gradient-to-t from-black/85 via-black/15 to-black/25"
              >
                {/* Top-left Category Badge */}
                <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider bg-black/75 text-white border border-white/15 backdrop-blur-md">
                    {activeExpandedCard.tag || activeExpandedCard.category || 'Intelligence'}
                  </span>
                </div>

                {/* Top-right Close Button */}
                <button
                  type="button"
                  onClick={closeModal}
                  className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-black/75 hover:bg-[#E5484D] text-white border border-white/20 backdrop-blur-md flex items-center justify-center text-sm transition-colors"
                  aria-label="Close modal"
                >
                  ✕
                </button>

                {/* Bottom Cinema / Telemetry Overlay Badges */}
                {(activeExpandedCard.rating || activeExpandedCard.releaseYear) && (
                  <div className="absolute bottom-4 left-4 right-4 z-10 flex items-center gap-2">
                    {activeExpandedCard.rating && (
                      <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/25 text-amber-200 border border-amber-400/40 backdrop-blur-md">
                        ★ {activeExpandedCard.rating}
                      </span>
                    )}
                    {activeExpandedCard.releaseYear && (
                      <span className="px-2.5 py-1 rounded-lg text-xs font-mono bg-black/75 text-white border border-white/15 backdrop-blur-md">
                        {activeExpandedCard.releaseYear}
                      </span>
                    )}
                  </div>
                )}
              </AdaptiveMediaFrame>
            ) : (
              <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-[#242424]">
                <span className="px-3 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider bg-[#101010] text-[#E5484D] border border-[#292929]">
                  {activeExpandedCard.tag || activeExpandedCard.category || 'Telemetry Record'}
                </span>
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-8 h-8 rounded-full bg-[#101010] hover:bg-[#E5484D] text-[#A3A3A3] hover:text-white border border-[#292929] flex items-center justify-center text-sm transition-colors"
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Modal Body */}
            <div className="p-5 sm:p-7 space-y-6">
              {/* 2. Structured Article Header & Metadata Pills */}
              <header className="space-y-2.5 border-b border-[#242424] pb-5">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F5F5F5] leading-snug tracking-tight">
                  {activeExpandedCard.title}
                </h2>
                {activeExpandedCard.subtitle && (
                  <p className="text-sm text-[#A3A3A3] leading-relaxed">
                    {activeExpandedCard.subtitle}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {activeExpandedCard.category === 'device_action' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E5484D]/15 border border-[#E5484D]/35 text-[11px] font-mono uppercase tracking-wider font-semibold text-[#E5484D]">
                      HOST ACTION
                    </span>
                  )}
                  {activeExpandedCard.executionMode && (
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-mono uppercase tracking-wider ${getExecutionModeBadgeClass(
                        activeExpandedCard.executionMode
                      )}`}
                    >
                      {activeExpandedCard.executionMode}
                    </span>
                  )}
                  {activeExpandedCard.category && activeExpandedCard.category !== 'device_action' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#101010] border border-[#292929] text-[11px] font-mono uppercase tracking-wider text-[#A3A3A3]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]" />
                      {activeExpandedCard.category}
                    </span>
                  )}
                  {activeExpandedCard.metrics && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#101010] border border-[#292929] text-[11px] font-mono text-[#CCCCCC]">
                      {activeExpandedCard.metrics}
                    </span>
                  )}
                  {activeExpandedCard.rating && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] font-semibold text-amber-400">
                      ★ {activeExpandedCard.rating}
                    </span>
                  )}
                  {activeExpandedCard.releaseYear && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#101010] border border-[#292929] text-[11px] font-mono text-[#A3A3A3]">
                      {activeExpandedCard.releaseYear}
                    </span>
                  )}
                </div>
              </header>

              {/* 2b. Full Multi-Paragraph Article Briefing */}
              <section className="space-y-4">
                <h3 className="text-[11px] font-mono uppercase tracking-widest text-[#737373]">
                  Detailed Briefing & Context
                </h3>

                {activeExpandedCard.category?.includes('code') ? (
                  <pre className="p-4 bg-[#0a0a0a] border border-[#242424] rounded-2xl text-xs font-mono text-[#D4D4D4] overflow-x-auto leading-relaxed jarvis-scroll">
                    <code>{modalArticleText}</code>
                  </pre>
                ) : (
                  <RichMessageRenderer
                    content={modalParagraphs.join('\n\n') || modalArticleText}
                  />
                )}

                {activeExpandedCard.codePreview && (
                  <div className="rounded-2xl border border-[#292929] bg-[#0a0a0a] overflow-hidden mt-3">
                    <div className="flex items-center justify-between px-4 py-2 border-b border-[#242424] bg-[#101010]">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#A3A3A3]">
                        {activeExpandedCard.language || activeExpandedCard.toolName || 'Execution Output'}
                      </span>
                      <button
                        type="button"
                        onClick={handleModalCopyCode}
                        className="text-[11px] font-mono text-[#CCCCCC] hover:text-white px-2.5 py-1 rounded-lg border border-[#292929] bg-[#141414] hover:bg-[#1f1f1f] transition-colors"
                      >
                        {modalCopied ? '✓ Copied' : 'Copy Code'}
                      </button>
                    </div>
                    <pre className="p-4 text-xs font-mono text-[#D4D4D4] overflow-x-auto leading-relaxed max-h-72 scrollbar-thin">
                      <code>{activeExpandedCard.codePreview}</code>
                    </pre>
                  </div>
                )}
              </section>

              {/* 3. Related Live Web & Search Results */}
              <section className="space-y-3 pt-2 border-t border-[#242424]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-mono uppercase tracking-widest text-[#737373]">
                    Related Search Results
                  </h3>
                  <span className="text-[11px] font-mono text-[#737373]">
                    {modalSources.length > 0 ? `${modalSources.length} Live Sources` : 'Google Index'}
                  </span>
                </div>

                {modalSources.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {modalSources.map((source, idx) => (
                      <a
                        key={source.url || idx}
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex flex-col justify-between gap-2 p-3.5 rounded-2xl bg-[#101010] border border-[#292929] hover:border-[#E5484D]/60 transition-all"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-[#A3A3A3] bg-[#181818] border border-[#292929] truncate max-w-[85%]">
                              {source.sourceDomain || getHostname(source.url)}
                            </span>
                            <span className="text-xs text-[#737373] group-hover:text-[#E5484D] transition-colors shrink-0">
                              ↗
                            </span>
                          </div>
                          <h4 className="text-xs sm:text-sm font-medium text-[#F5F5F5] group-hover:text-[#E5484D] transition-colors line-clamp-2 leading-snug">
                            {source.title}
                          </h4>
                          {source.snippet && (
                            <p className="text-xs text-[#A3A3A3] line-clamp-2 leading-relaxed">
                              {source.snippet}
                            </p>
                          )}
                        </div>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#737373] py-2">
                    Open a live Google Search below to browse full web coverage on this topic.
                  </p>
                )}
              </section>

              {/* 4. Action Footer */}
              <footer className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-[#242424]">
                <a
                  href={googleSearchHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-medium bg-[#101010] hover:bg-[#181818] text-[#F5F5F5] border border-[#292929] transition-colors"
                >
                  <span>Open Google Search</span>
                  <span>↗</span>
                </a>

                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 text-xs font-medium text-[#A3A3A3] hover:text-white transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleModalFollowUp}
                    className="px-4 py-2 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-xl transition-colors shadow-sm"
                  >
                    Ask Follow-up in JARVIS →
                  </button>
                </div>
              </footer>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
