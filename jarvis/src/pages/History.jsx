import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { historyService } from '../services/historyService';

// [FULLSTACK-WIRE]: History page loads real Supabase PostgreSQL records when signed in, or localStorage records in guest mode
export default function History({ isLoggedIn = false, user = null }) {
  const navigate = useNavigate();
  const scopeId = historyService.getScopeId(user, isLoggedIn);

  const [conversations, setConversations] = useState(() =>
    isLoggedIn ? [] : historyService.getConversations('guest')
  );
  const [loading, setLoading] = useState(isLoggedIn);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [showClearModal, setShowClearModal] = useState(false);

  useEffect(() => {
    let active = true;
    const syncList = () => {
      historyService.fetchConversations({ userId: scopeId, isLoggedIn }).then((list) => {
        if (active) {
          setConversations(list);
          setLoading(false);
        }
      });
    };

    syncList();
    window.addEventListener('jarvis_history_updated', syncList);
    return () => {
      active = false;
      window.removeEventListener('jarvis_history_updated', syncList);
    };
  }, [scopeId, isLoggedIn]);

  const filteredConversations = useMemo(() => {
    return conversations
      .filter((conv) => {
        const query = searchQuery.toLowerCase().trim();
        if (!query) return true;
        const inTitle = (conv.title || '').toLowerCase().includes(query);
        const inPreview = (conv.preview || '').toLowerCase().includes(query);
        return inTitle || inPreview;
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') {
          return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        }
        if (sortBy === 'messages') {
          return (b.messageCount || 0) - (a.messageCount || 0);
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [conversations, searchQuery, sortBy]);

  const formatDate = (isoString) => {
    if (!isoString) return 'Recent';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Recent';
    }
  };

  // [FULLSTACK-WIRE]: Pass full conversation object (messages + cards) and ID to Home for immediate restoration
  const handleOpenConversation = (conv) => {
    navigate('/', { state: { conversationId: conv.id, conversation: conv } });
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    await historyService.deleteConversation(convId, { userId: scopeId, isLoggedIn });
  };

  const handleConfirmClear = async () => {
    await historyService.clearHistory({ userId: scopeId, isLoggedIn });
    setShowClearModal(false);
  };

  return (
    <main className="w-full min-h-[calc(100vh-8rem)] py-10 px-4 sm:px-6 lg:px-8 font-sans bg-[#080808]">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Header Block */}
        <div className="bg-[#141414] border border-[#292929] rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D] animate-pulse"></span>
              <h1 className="text-xl font-semibold text-[#F5F5F5] tracking-tight">
                Conversation History
              </h1>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1.5 pl-3.5">
              Review, search, restore, and manage previous JARVIS neural dialogues.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            {conversations.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearModal(true)}
                className="px-3.5 py-1.5 text-xs text-[#A3A3A3] hover:text-[#E5484D] border border-[#292929] hover:border-[#383838] bg-[#101010] rounded-lg transition-colors font-medium"
              >
                Clear History
              </button>
            )}
          </div>
        </div>

        {/* Scope Banner (Guest vs Authenticated User) */}
        {!isLoggedIn ? (
          <div className="p-4 rounded-xl bg-[#141414] border border-[#292929] flex items-center justify-between text-xs text-[#A3A3A3]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500/80" />
              <span>
                <strong className="text-[#F5F5F5]">Guest Session:</strong> Records are saved locally in this browser. Sign in to sync across devices via Supabase.
              </span>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-[#101010] border border-[#292929] flex items-center justify-between text-xs text-[#737373]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>
                Cloud Archive: <strong className="text-[#F5F5F5]">{user?.name || 'Agent'}</strong> ({user?.email || scopeId})
              </span>
            </div>
          </div>
        )}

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
              placeholder="Search dialogues by title or topic..."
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
              <option value="messages" className="bg-[#141414]">Sort: Most Messages</option>
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#737373]">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        {/* Conversation List / Loading / Empty State */}
        {loading ? (
          <div className="bg-[#141414] border border-[#292929] rounded-xl p-12 text-center text-xs text-[#A3A3A3]">
            Loading saved dialogues...
          </div>
        ) : filteredConversations.length > 0 ? (
          <div className="space-y-2.5">
            {filteredConversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => handleOpenConversation(conv)}
                className="group bg-[#141414] hover:bg-[#181818] border border-[#292929] hover:border-[#383838] rounded-xl p-4 sm:p-5 transition-all duration-200 cursor-pointer shadow-sm relative"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2 pr-8 sm:pr-0">
                  <h3 className="text-sm font-medium text-[#F5F5F5] group-hover:text-white transition-colors truncate">
                    {conv.title}
                  </h3>
                  <div className="flex items-center gap-2.5 text-[11px] text-[#737373] shrink-0">
                    <span>{formatDate(conv.updatedAt)}</span>
                    <span className="w-1 h-1 rounded-full bg-[#383838]"></span>
                    <span>{conv.messageCount || conv.messages?.length || 0} msgs</span>
                    {conv.cards && conv.cards.length > 0 && (
                      <>
                        <span className="w-1 h-1 rounded-full bg-[#383838]"></span>
                        <span className="text-[#E5484D]">{conv.cards.length} card{conv.cards.length > 1 ? 's' : ''}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs text-[#A3A3A3] line-clamp-2 leading-relaxed flex-1">
                    {conv.preview || 'Conversation recorded.'}
                  </p>

                  {/* Individual Delete Action */}
                  <button
                    type="button"
                    onClick={(e) => handleDeleteConversation(e, conv.id)}
                    title="Delete Conversation"
                    className="p-1.5 rounded-lg text-[#737373] hover:text-[#E5484D] hover:bg-[#201010] border border-transparent hover:border-[#5A2326] transition-colors shrink-0"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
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
              {searchQuery ? 'No matching dialogues' : 'No saved conversations'}
            </h3>
            <p className="text-xs text-[#737373] max-w-sm">
              {searchQuery
                ? `No sessions found matching "${searchQuery}".`
                : 'Interact with JARVIS on the Home console to automatically record conversations.'}
            </p>
          </div>
        )}

        {/* Clear Confirmation Modal */}
        {showClearModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans animate-fade-in">
            <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-6 shadow-2xl">
              <h3 className="text-sm font-semibold text-[#F5F5F5] mb-2">
                Clear Saved History
              </h3>
              <p className="text-xs text-[#A3A3A3] leading-relaxed mb-4">
                Are you sure you want to delete all saved dialogues for this session? This action cannot be reversed.
              </p>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowClearModal(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClear}
                  className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg shadow-sm"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}
