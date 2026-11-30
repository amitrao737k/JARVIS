import React, { useState, useMemo } from 'react';

const INITIAL_CONVERSATIONS = [
  {
    id: 'conv-1',
    title: 'Quantum Computing Fundamentals & Qubits',
    preview: 'A qubit can exist in a superposition of states |0⟩ and |1⟩, enabling parallel computation channels...',
    date: '2026-10-28T09:30:00Z',
    messageCount: 14,
  },
  {
    id: 'conv-2',
    title: 'Vite React Tailwind Dashboard Architecture',
    preview: 'Structuring modular account settings and decoupling UI state from local storage...',
    date: '2026-10-27T16:45:00Z',
    messageCount: 8,
  },
  {
    id: 'conv-3',
    title: 'Neural Network Optimizer Comparison',
    preview: 'AdamW decouples weight decay from the gradient update calculations, preventing regularization interference...',
    date: '2026-10-24T11:15:00Z',
    messageCount: 22,
  },
];

export default function History() {
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const filteredConversations = useMemo(() => {
    return conversations
      .filter((conv) => {
        const query = searchQuery.toLowerCase().trim();
        return (
          conv.title.toLowerCase().includes(query) ||
          conv.preview.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        return sortBy === 'newest' ? timeB - timeA : timeA - timeB;
      });
  }, [conversations, searchQuery, sortBy]);

  const formatDate = (isoString) => {
    return new Date(isoString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <main className="w-full min-h-[calc(100vh-8rem)] py-10 px-4 sm:px-6 lg:px-8 font-sans bg-[#080808]">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Header Block */}
        <div className="bg-[#141414] border border-[#292929] rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
              <h1 className="text-xl font-semibold text-[#F5F5F5] tracking-tight">
                Conversation History
              </h1>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1.5 pl-3.5">
              Review and manage previous neural dialogues and intelligence logs.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            {conversations.length > 0 ? (
              <button
                type="button"
                onClick={() => setConversations([])}
                className="px-3 py-1.5 text-xs text-[#A3A3A3] hover:text-[#E5484D] border border-[#292929] hover:border-[#383838] bg-[#101010] rounded-lg transition-colors"
              >
                Clear Demo Records
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConversations(INITIAL_CONVERSATIONS)}
                className="px-3 py-1.5 text-xs text-[#F5F5F5] border border-[#292929] hover:border-[#383838] bg-[#141414] rounded-lg transition-colors"
              >
                Restore Records
              </button>
            )}
          </div>
        </div>

        {/* Search & Sort Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <span className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-[#737373]">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1010.5 18a7.5 7.5 0 006.15-3.15z" />
              </svg>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dialogues by topic or keywords..."
              className="w-full bg-[#101010] border border-[#292929] focus:border-[#383838] focus:ring-1 focus:ring-[#383838] rounded-lg pl-10 pr-4 py-2 text-xs text-[#F5F5F5] placeholder-[#737373] outline-none transition-colors"
            />
          </div>

          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full bg-[#101010] border border-[#292929] focus:border-[#383838] rounded-lg px-3 py-2 text-xs text-[#A3A3A3] focus:text-[#F5F5F5] outline-none appearance-none cursor-pointer pr-8"
            >
              <option value="newest" className="bg-[#141414]">Sort: Most Recent</option>
              <option value="oldest" className="bg-[#141414]">Sort: Oldest First</option>
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#737373]">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        {/* Conversation List / Minimalist Empty State */}
        {filteredConversations.length > 0 ? (
          <div className="space-y-2.5">
            {filteredConversations.map((conv) => (
              <div
                key={conv.id}
                className="group bg-[#141414] hover:bg-[#181818] border border-[#292929] hover:border-[#383838] rounded-xl p-4 sm:p-5 transition-all duration-200 cursor-pointer"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2">
                  <h3 className="text-sm font-medium text-[#F5F5F5] group-hover:text-white transition-colors truncate">
                    {conv.title}
                  </h3>
                  <div className="flex items-center gap-2.5 text-[11px] text-[#737373] shrink-0">
                    <span>{formatDate(conv.date)}</span>
                    <span className="w-1 h-1 rounded-full bg-[#383838]"></span>
                    <span>{conv.messageCount} messages</span>
                  </div>
                </div>
                <p className="text-xs text-[#A3A3A3] line-clamp-2 leading-relaxed">
                  {conv.preview}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-[#141414] border border-[#292929] rounded-xl p-12 text-center flex flex-col items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-[#101010] border border-[#292929] flex items-center justify-center text-[#737373] mb-3">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="text-sm font-medium text-[#F5F5F5] mb-1">
              {searchQuery ? 'No matching conversations' : 'No previous dialogues'}
            </h3>
            <p className="text-xs text-[#737373] max-w-sm">
              {searchQuery
                ? `No sessions found matching "${searchQuery}".`
                : 'Your conversations will appear here once you begin interacting with JARVIS.'}
            </p>
          </div>
        )}

      </div>
    </main>
  );
}