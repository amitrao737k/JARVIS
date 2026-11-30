import React, { useState, useEffect } from 'react';
import AdaptiveResultCard from './AdaptiveResultCard';

export default function HoloPanel({ panels = [] }) {
  const [selectedCardId, setSelectedCardId] = useState(null);

  // Auto-focus latest arriving card
  useEffect(() => {
    if (panels.length > 0) {
      setSelectedCardId(panels[panels.length - 1].id);
    }
  }, [panels]);

  if (!panels || panels.length === 0) return null;

  const currentCard = panels.find(p => p.id === selectedCardId) || panels[panels.length - 1];

  return (
    <div className="w-full flex flex-col gap-3 font-sans">
      {/* Featured Primary Card */}
      <div className="w-full">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#292929] text-[11px] text-[#737373]">
          <span className="flex items-center gap-1.5 font-medium text-[#A3A3A3]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
            Active Telemetry
          </span>
          <span>{panels.length} Record{panels.length > 1 ? 's' : ''}</span>
        </div>
        <AdaptiveResultCard card={currentCard} isSelected={true} />
      </div>

      {/* Card History Filmstrip / Thumbnail Gallery */}
      {panels.length > 1 && (
        <div className="pt-2">
          <p className="text-[10px] uppercase font-semibold tracking-wider text-[#737373] mb-1.5">
            Card History Gallery
          </p>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {panels.map((p, idx) => {
              const isSelected = p.id === currentCard.id;
              return (
                <button
                  key={p.id || idx}
                  type="button"
                  onClick={() => setSelectedCardId(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors shrink-0 text-left ${
                    isSelected
                      ? 'bg-[#E5484D] text-white border-[#E5484D]'
                      : 'bg-[#101010] text-[#A3A3A3] border-[#292929] hover:border-[#383838] hover:text-[#F5F5F5]'
                  }`}
                >
                  <span className="block text-[9px] uppercase tracking-wider opacity-80">{p.tag}</span>
                  <span className="block font-semibold truncate max-w-[90px]">{p.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}