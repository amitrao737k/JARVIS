import React from 'react';

export default function AdaptiveResultCard({ card, onSelect, isSelected = false }) {
  if (!card) return null;

  // Render content according to structured category
  const renderCardContent = () => {
    switch (card.tag?.toLowerCase()) {
      case 'weather':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-3xl font-semibold text-[#F5F5F5]">28°C</span>
                <p className="text-xs text-[#A3A3A3] mt-0.5">Partly Cloudy • Pune</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#101010] border border-[#292929] flex items-center justify-center text-[#E5484D]">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#292929] text-[11px] text-[#737373]">
              <div>Humidity: <span className="text-[#A3A3A3]">48%</span></div>
              <div>Wind: <span className="text-[#A3A3A3]">12 km/h</span></div>
            </div>
          </div>
        );

      case 'clock':
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-mono text-[#F5F5F5]">{card.title}</span>
              <span className="text-[10px] uppercase tracking-wider text-[#E5484D] bg-[#2A1415] border border-[#5A2326] px-2 py-0.5 rounded">
                IST (Sync)
              </span>
            </div>
            <p className="text-xs text-[#A3A3A3]">{card.text}</p>
          </div>
        );

      case 'tech':
      case 'sports':
      case 'business':
      case 'world':
      case 'news':
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-semibold text-[#E5484D] tracking-wider">
                {card.tag} Wire
              </span>
              <span className="text-[10px] text-[#737373]">Live Feed</span>
            </div>
            <h4 className="text-xs font-semibold text-[#F5F5F5] leading-snug">{card.title}</h4>
            <p className="text-xs text-[#A3A3A3] line-clamp-2 leading-relaxed">{card.text}</p>
          </div>
        );

      case 'sci-fi':
      case 'thriller':
      case 'drama':
      case 'movie':
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-semibold text-[#A3A3A3] tracking-wider">
                Cinema • {card.tag}
              </span>
              <span className="text-[10px] text-[#E5484D]">Stark Curated</span>
            </div>
            <h4 className="text-xs font-semibold text-[#F5F5F5]">{card.title}</h4>
            <p className="text-xs text-[#A3A3A3] leading-relaxed">{card.text}</p>
          </div>
        );

      case 'snippet':
      case 'tip':
      case 'code':
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-[#E5484D] uppercase">{card.tag}</span>
              <span className="text-[10px] text-[#737373]">v1.0.4</span>
            </div>
            <h4 className="text-xs font-semibold text-[#F5F5F5]">{card.title}</h4>
            <pre className="p-2 bg-[#080808] border border-[#292929] rounded text-[11px] font-mono text-[#A3A3A3] overflow-x-auto">
              <code>{card.text}</code>
            </pre>
          </div>
        );

      default:
        return (
          <div>
            <span className="text-[10px] uppercase font-semibold text-[#737373] tracking-wider">
              {card.tag || 'Intelligence Data'}
            </span>
            <h4 className="text-xs font-semibold text-[#F5F5F5] mt-1">{card.title}</h4>
            <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">{card.text}</p>
          </div>
        );
    }
  };

  return (
    <div
      onClick={() => onSelect?.(card)}
      className={`relative w-full rounded-xl border p-4 bg-[#141414] transition-all duration-200 cursor-pointer ${
        isSelected
          ? 'border-[#E5484D] ring-1 ring-[#E5484D]/40 shadow-lg'
          : 'border-[#292929] hover:border-[#383838] hover:bg-[#181818]'
      }`}
    >
      {renderCardContent()}
    </div>
  );
}