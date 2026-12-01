import { useState } from 'react';
import AdaptiveResultCard from './AdaptiveResultCard';

// [FINAL-HUD]: Non-overlapping Left & Right Peripheral Spatial HUD Wings + Modal Drawer
export default function HoloPanel({ panels = [], onFollowUp }) {
  const [selectedTag, setSelectedTag] = useState('ALL');
  const [expandedCard, setExpandedCard] = useState(null);

  if (!panels || panels.length === 0) return null;

  const visibleCap = panels.slice(0, 6);
  const tags = ['ALL', ...new Set(visibleCap.map((p) => p.tag).filter(Boolean))];

  const activeTag = tags.some((t) => t.toUpperCase() === selectedTag.toUpperCase())
    ? selectedTag
    : 'ALL';

  const activeExpandedCard = expandedCard
    ? visibleCap.find((p) => (p.id && p.id === expandedCard.id) || p.title === expandedCard.title) || null
    : null;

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
      setExpandedCard(null);
    }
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

  return (
    <>
      {/* [FINAL-HUD]: Desktop Left Wing (never overlaps center 3D centerpiece or bottom dock) */}
      {leftCards.length > 0 && (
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
      {rightCards.length > 0 && (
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

      {/* Interactive Card Detail Modal */}
      {activeExpandedCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in"
          onClick={() => setExpandedCard(null)}
        >
          <div
            className="relative w-full max-w-lg bg-[#141414] border border-[#292929] rounded-2xl p-6 shadow-2xl text-left font-sans max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-[#242424] mb-4">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#E5484D] font-semibold tracking-wider">
                  {activeExpandedCard.tag || 'Telemetry Record'}
                </span>
                <h3 className="text-base sm:text-lg font-semibold text-[#F5F5F5] mt-1">
                  {activeExpandedCard.title}
                </h3>
                {activeExpandedCard.subtitle && (
                  <p className="text-xs text-[#A3A3A3] mt-0.5">{activeExpandedCard.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setExpandedCard(null)}
                className="p-1.5 text-[#737373] hover:text-white rounded-lg transition-colors"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            {activeExpandedCard.metrics && (
              <div className="mb-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#101010] border border-[#292929] text-xs font-mono text-[#CCCCCC]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]" />
                <span>{activeExpandedCard.metrics}</span>
              </div>
            )}

            <div className="space-y-4 mb-6">
              {activeExpandedCard.category?.includes('code') ? (
                <pre className="p-3 bg-[#0a0a0a] border border-[#242424] rounded-xl text-xs font-mono text-[#D4D4D4] overflow-x-auto">
                  <code>{activeExpandedCard.text}</code>
                </pre>
              ) : (
                <p className="text-xs sm:text-sm text-[#CCCCCC] leading-relaxed whitespace-pre-line">
                  {activeExpandedCard.text}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#242424]">
              {activeExpandedCard.url ? (
                <a
                  href={activeExpandedCard.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#A3A3A3] hover:text-white underline underline-offset-4"
                >
                  Visit External Source ↗
                </a>
              ) : (
                <span className="text-[11px] text-[#737373]">Live JARVIS Telemetry</span>
              )}

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setExpandedCard(null)}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-white transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleModalFollowUp}
                  className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg transition-colors shadow-sm"
                >
                  Ask Follow-up →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
