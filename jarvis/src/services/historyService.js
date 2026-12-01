import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

// [FULLSTACK-WIRE]: Hybrid historyService — Supabase PostgreSQL persistence for authenticated users, localStorage for guest sessions
const STORAGE_KEY = 'jarvis_chat_history_v1';

function buildTitleAndPreview(title, messages) {
  let resolvedTitle = title;
  if (!resolvedTitle || resolvedTitle === 'New Conversation') {
    const firstUser = messages.find((m) => m.role === 'user');
    if (firstUser && firstUser.text) {
      resolvedTitle = firstUser.text.trim();
      if (resolvedTitle.length > 42) {
        resolvedTitle = `${resolvedTitle.slice(0, 42).trim()}...`;
      }
    } else {
      resolvedTitle = 'Assistance Dialogue';
    }
  }
  const lastMsg = messages[messages.length - 1];
  const preview = lastMsg?.text ? lastMsg.text.slice(0, 110) : 'Active intelligence session';
  return { resolvedTitle, preview };
}

// [LIVE-ENGINE]: Ensure card image/cinema metadata persists cleanly in cloud & local history
function sanitizeCardForStorage(c) {
  if (!c || typeof c !== 'object') return c;
  return {
    ...c,
    imageUrl: c.imageUrl || null,
    backdropUrl: c.backdropUrl || null,
    rating: c.rating ?? null,
    releaseYear: c.releaseYear ?? null,
  };
}

function mapRowToRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    preview: row.preview || '',
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
    messages: Array.isArray(row.messages) ? row.messages : [],
    cards: Array.isArray(row.cards) ? row.cards.map(sanitizeCardForStorage) : [],
    userId: row.user_id || row.userId || 'guest',
    messageCount: row.message_count ?? row.messageCount ?? (Array.isArray(row.messages) ? row.messages.length : 0),
  };
}

function readLocalAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function emitHistoryUpdated(detail = {}) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('jarvis_history_updated', { detail }));
  }
}

export const historyService = {
  getScopeId(user, isLoggedIn) {
    if (isLoggedIn && user) {
      return user.id || user.email || 'authenticated_user';
    }
    return 'guest';
  },

  // Synchronous local reader for instant guest initialization
  getConversations(scopeId = 'guest') {
    return readLocalAll()
      .filter((c) => c.userId === scopeId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },

  getConversationById(id) {
    return readLocalAll().find((c) => c.id === id) || null;
  },

  // [FULLSTACK-WIRE]: Async cloud/local list loader
  async fetchConversations({ userId = 'guest', isLoggedIn = false } = {}) {
    if (isLoggedIn && isSupabaseConfigured && supabase && userId && userId !== 'guest') {
      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });

      if (error) {
        console.warn('[FULLSTACK-WIRE]: Supabase fetchConversations failed, falling back:', error.message);
        return this.getConversations(userId);
      }
      return (data || []).map(mapRowToRecord);
    }

    return this.getConversations('guest');
  },

  // [FULLSTACK-WIRE]: Async cloud/local single conversation loader for restoration
  async fetchConversationById(id, { userId = 'guest', isLoggedIn = false } = {}) {
    if (!id) return null;

    if (isLoggedIn && isSupabaseConfigured && supabase && userId && userId !== 'guest') {
      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();

      if (!error && data) {
        return mapRowToRecord(data);
      }
    }

    return this.getConversationById(id);
  },

  // [FULLSTACK-WIRE]: Save conversation to Supabase (when authenticated & saveHistory enabled) or localStorage (guest)
  async saveConversation({
    id,
    title,
    messages = [],
    cards = [],
    userId = 'guest',
    isLoggedIn = false,
    saveHistory = true,
  }) {
    if (!id || !Array.isArray(messages) || messages.length === 0) return null;
    if (saveHistory === false) return null;

    const { resolvedTitle, preview } = buildTitleAndPreview(title, messages);
    const updatedAt = new Date().toISOString();
    const persistedCards = Array.isArray(cards) ? cards.map(sanitizeCardForStorage) : [];

    if (isLoggedIn && isSupabaseConfigured && supabase && userId && userId !== 'guest') {
      const dbPayload = {
        id,
        user_id: userId,
        title: resolvedTitle,
        preview,
        messages,
        cards: persistedCards,
        message_count: messages.length,
        updated_at: updatedAt,
      };

      const { data, error } = await supabase
        .from('conversations')
        .upsert(dbPayload, { onConflict: 'id' })
        .select()
        .maybeSingle();

      if (!error) {
        emitHistoryUpdated({ id, userId });
        return mapRowToRecord(data || dbPayload);
      }
      console.warn('[FULLSTACK-WIRE]: Supabase saveConversation failed:', error.message);
    }

    try {
      const all = readLocalAll();
      const scope = isLoggedIn ? userId : 'guest';
      const existingIndex = all.findIndex((c) => c.id === id);
      const updatedRecord = {
        id,
        title: resolvedTitle,
        preview,
        updatedAt,
        messages,
        cards: persistedCards,
        userId: scope,
        messageCount: messages.length,
      };

      if (existingIndex >= 0) {
        all[existingIndex] = { ...all[existingIndex], ...updatedRecord };
      } else {
        all.unshift(updatedRecord);
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      emitHistoryUpdated({ id, userId: scope });
      return updatedRecord;
    } catch (e) {
      console.error('[FULLSTACK-WIRE]: Failed to persist conversation locally:', e);
      return null;
    }
  },

  // [FULLSTACK-WIRE]: Delete single conversation from Supabase or localStorage
  async deleteConversation(id, { userId = 'guest', isLoggedIn = false } = {}) {
    if (!id) return false;

    if (isLoggedIn && isSupabaseConfigured && supabase && userId && userId !== 'guest') {
      const { error } = await supabase
        .from('conversations')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (error) {
        console.error('[FULLSTACK-WIRE]: Supabase deleteConversation failed:', error.message);
        return false;
      }
    }

    try {
      const filtered = readLocalAll().filter((c) => c.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
      emitHistoryUpdated({ id, userId });
      return true;
    } catch (e) {
      console.error('[FULLSTACK-WIRE]: Failed to delete local conversation:', e);
      return false;
    }
  },

  // [FULLSTACK-WIRE]: Count saved records for live feedback in ChatHistorySection
  async getHistoryCount({ userId = 'guest', isLoggedIn = false } = {}) {
    if (isLoggedIn && isSupabaseConfigured && supabase && userId && userId !== 'guest') {
      const { count, error } = await supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId);

      if (!error && typeof count === 'number') {
        return count;
      }
    }
    const scope = isLoggedIn ? userId : 'guest';
    return this.getConversations(scope).length;
  },

  // [FULLSTACK-WIRE]: Clear all conversations for user scope in Supabase + local cache, returning deleted/remaining counts
  async clearHistory(scopeOrOpts = 'guest') {
    const opts =
      typeof scopeOrOpts === 'string'
        ? { userId: scopeOrOpts, isLoggedIn: scopeOrOpts !== 'guest' }
        : scopeOrOpts || { userId: 'guest', isLoggedIn: false };

    const { userId = 'guest', isLoggedIn = false } = opts;
    let deletedCount = 0;

    if (isLoggedIn && isSupabaseConfigured && supabase && userId && userId !== 'guest') {
      const { data: deletedRows, error } = await supabase
        .from('conversations')
        .delete()
        .eq('user_id', userId)
        .select('id');

      if (error) {
        console.error('[FULLSTACK-WIRE]: Supabase clearHistory failed:', error.message);
        throw error;
      }
      deletedCount = Array.isArray(deletedRows) ? deletedRows.length : 0;
    }

    try {
      const all = readLocalAll();
      const targetScope = isLoggedIn ? userId : 'guest';
      const localMatches = all.filter((c) => c.userId === targetScope).length;
      if (!isLoggedIn) deletedCount = localMatches;
      const remaining = all.filter((c) => c.userId !== targetScope);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
    } catch (e) {
      console.error('[FULLSTACK-WIRE]: Failed to clear local history cache:', e);
    }

    emitHistoryUpdated({ scopeId: userId });
    const remainingCount = await this.getHistoryCount({ userId, isLoggedIn });
    return { ok: true, deletedCount, remainingCount };
  },
};
