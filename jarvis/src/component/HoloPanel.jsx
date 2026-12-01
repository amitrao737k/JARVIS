import { useState } from 'react';
import AdaptiveResultCard from './AdaptiveResultCard';

// [UPGRADE-2]: Dynamic Multi-Card HUD with asymmetric bento grid, card detail expansion modal, and follow-up prompt dispatcher
export default function HoloPanel({ panels = [], onFollowUp }) {
  const [selectedTag, setSelectedTag] = useState('ALL');
  const [expandedCard, setExpandedCard] = useState(null);

  if (!panels || panels.length === 0) return null;

  // [UPGRADE-2]: Extract distinct tags for the gallery filter bar
  const tags = ['ALL', ...new Set(panels.map((p) => p.tag).filter(Boolean))];

  // [STABILITY-FIX]: Derive activeTag so if a previous filter tag no longer exists in updated panels, it automatically falls back to 'ALL' without setState-in-effect
  const activeTag = tags.some((t) => t.toUpperCase() === selectedTag.toUpperCase())
    ? selectedTag
    : 'ALL';

  // [STABILITY-FIX]: Derive activeExpandedCard from current panels so stale modals clear automatically when panels update or reset
  const activeExpandedCard = expandedCard
    ? panels.find((p) => (p.id && p.id === expandedCard.id) || p.title === expandedCard.title) || null
    : null;

  const filteredPanels =
    activeTag === 'ALL'
      ? panels
      : panels.filter((p) => (p.tag || '').toUpperCase() === activeTag.toUpperCase());

  const handleCardClick = (card) => {
    setExpandedCard(card);
  };

  const handleModalFollowUp = () => {
    if (activeExpandedCard) {
      onFollowUp?.(`Tell me more about ${activeExpandedCard.title}`);
      setExpandedCard(null);
    }
  };

  return (
    <div className="w-full flex flex-col gap-3 font-sans">
      
      {/* Telemetry Header & Filter Ribbon */}
      <div className="flex flex-col gap-2 pb-2 border-b border-[#242424]">
        <div className="flex items-center justify-between text-[11px] text-[#737373]">
          <span className="flex items-center gap-1.5 font-medium text-[#A3A3A3]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D] animate-pulse" />
            Active Telemetry HUD
          </span>
          <span className="font-mono text-[10px] text-[#A3A3A3]">
            {filteredPanels.length} of {panels.length} Card{panels.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* Card Gallery Filter Strip */}
        {tags.length > 2 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-mono tracking-wider transition-colors shrink-0 uppercase ${
                  activeTag === tag
                    ? 'bg-[#E5484D] text-white font-semibold shadow-sm'
                    : 'bg-[#101010] text-[#737373] hover:text-[#CCCCCC] border border-[#242424]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* [UPGRADE-2]: Asymmetric Bento Grid Layout (Desktop: 2 columns; Mobile: single column stack) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[calc(100vh-14rem)] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10">
        {filteredPanels.map((card, idx) => {
          // Asymmetric sizing rule:
          // 1st card spans 2 columns if total count is odd or explicitly sized 'full'
          const shouldSpanFull =
            card.size === 'full' ||
            filteredPanels.length === 1 ||
            (idx === 0 && filteredPanels.length % 2 === 1);

          return (
            <div
              key={card.id || idx}
              className={shouldSpanFull ? 'col-span-1 md:col-span-2' : 'col-span-1'}
            >
              <AdaptiveResultCard
                card={card}
                onSelect={() => handleCardClick(card)}
                onFollowUp={onFollowUp}
                isSelected={activeExpandedCard?.id === card.id}
              />
            </div>
          );
        })}
      </div>

      {/* [UPGRADE-2]: Interactive Card Detail Modal / Drawer */}
      {activeExpandedCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in"
          onClick={() => setExpandedCard(null)}
        >
          <div
            className="relative w-full max-w-lg bg-[#141414] border border-[#292929] rounded-2xl p-6 shadow-2xl text-left font-sans max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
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

            {/* Metrics Badge */}
            {activeExpandedCard.metrics && (
              <div className="mb-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#101010] border border-[#292929] text-xs font-mono text-[#CCCCCC]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]" />
                <span>{activeExpandedCard.metrics}</span>
              </div>
            )}

            {/* Content Body */}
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

            {/* Modal Action Footer */}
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
    </div>
  );
}
