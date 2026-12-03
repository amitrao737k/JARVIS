// [JARVIS-V2-MEMORY-EDGE]: 3-Tier Persistent Memory Service (Rolling Window + Summary, Durable Profile, Active Artifact) + Secret Sanitizer & Guest Persistence
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';

const PROFILE_KEY = 'jarvis_memory_profile_v1';
const SESSION_SUMMARY_KEY = 'jarvis_session_summary_v1';
const GUEST_SESSION_KEY = 'jarvis_guest_active_session_v1';

const VALID_CATEGORIES = ['preference', 'project', 'stack', 'personal_note'];

function readJson(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors cleanly
  }
}

// Secret patterns stripped before saving any memory or summary
const SECRET_PATTERNS = [
  /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{8,}\b/g,
  /\bAIza[0-9A-Za-z_-]{12,}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]+)?\b/g,
  /\b(?:ghp|gho|ghu|ghs|sbp|sb_secret|xox[baprs])_[A-Za-z0-9_-]{8,}\b/gi,
  /\bBearer\s+[A-Za-z0-9._-]{8,}\b/gi,
];

const KEY_VALUE_SECRET_REGEX =
  /\b(password|passwd|pwd|api[_-]?key|access[_-]?token|refresh[_-]?token|secret[_-]?key|client[_-]?secret|private[_-]?key)\s*[:=]\s*([^\s,;]+)/gi;

export function sanitizeMemoryText(rawText = '') {
  if (typeof rawText !== 'string') return '';
  let cleaned = rawText.trim();
  if (!cleaned) return '';

  for (const pattern of SECRET_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[REDACTED_CREDENTIAL]');
  }

  cleaned = cleaned.replace(KEY_VALUE_SECRET_REGEX, '$1=[REDACTED]');
  return cleaned.replace(/\s+/g, ' ').trim();
}

export function hasRedactedCredential(sanitized = '') {
  return sanitized.includes('[REDACTED_CREDENTIAL]') || sanitized.includes('[REDACTED]');
}

function readProfileStore() {
  const data = readJson(PROFILE_KEY, {});
  return {
    memories: Array.isArray(data?.memories) ? data.memories : [],
    lastGeneratedArtifact: data?.lastGeneratedArtifact || null,
  };
}

function writeProfileStore(store) {
  writeJson(PROFILE_KEY, store);
}

function classifyFactCategory(factText = '', explicitCategory = '') {
  if (VALID_CATEGORIES.includes(explicitCategory)) return explicitCategory;
  const lower = factText.toLowerCase();
  if (/\b(react|next\.?js|vue|svelte|node|python|typescript|javascript|tailwind|supabase|postgres|docker|aws|vite|stack|framework|database|sqlite|redis)\b/.test(lower)) {
    return 'stack';
  }
  if (/\b(building|project|app|repo|startup|saas|jarvis|dashboard|working on|portfolio)\b/.test(lower)) {
    return 'project';
  }
  if (/\b(prefer|like|love|hate|always|never|dark mode|light mode|concise|brief|hindi|english|tab|spaces)\b/.test(lower)) {
    return 'preference';
  }
  return 'personal_note';
}

export const memoryService = {
  // Tier 2: Persistent User Profile CRUD
  getMemories() {
    return readProfileStore().memories;
  },

  addMemory({ category = '', fact = '' } = {}) {
    const raw = String(fact || '').trim();
    if (!raw) return { ok: false, error: 'Fact cannot be empty.' };

    const sanitized = sanitizeMemoryText(raw);
    if (!sanitized || sanitized.replace(/\[REDACTED(?:_CREDENTIAL)?\]/g, '').trim().length < 3) {
      return { ok: false, blocked: true, error: 'Blocked storing raw credential or password in memory.' };
    }

    const store = readProfileStore();
    const resolvedCategory = classifyFactCategory(sanitized, category);
    const normalizedLower = sanitized.toLowerCase();

    const duplicate = store.memories.find(
      (m) => m.fact.toLowerCase() === normalizedLower
    );
    if (duplicate) {
      return { ok: true, entry: duplicate, duplicate: true, redacted: hasRedactedCredential(sanitized) };
    }

    const entry = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: resolvedCategory,
      fact: sanitized,
      updatedAt: new Date().toISOString(),
    };

    store.memories = [entry, ...store.memories].slice(0, 40);
    writeProfileStore(store);

    return { ok: true, entry, redacted: hasRedactedCredential(sanitized) };
  },

  deleteMemory(id) {
    const store = readProfileStore();
    const next = store.memories.filter((m) => m.id !== id);
    store.memories = next;
    writeProfileStore(store);
    return next;
  },

  clearMemories() {
    const store = readProfileStore();
    store.memories = [];
    writeProfileStore(store);
    return [];
  },

  forgetMatchingMemory(query = '') {
    const needle = String(query || '').trim().toLowerCase();
    if (!needle) return { removedCount: 0, memories: this.getMemories() };

    const terms = needle.split(/\s+/).filter((w) => w.length > 2);
    const store = readProfileStore();
    const before = store.memories.length;

    const remaining = store.memories.filter((m) => {
      const hay = m.fact.toLowerCase();
      if (hay.includes(needle)) return false;
      if (terms.length > 0 && terms.every((t) => hay.includes(t))) return false;
      return true;
    });

    store.memories = remaining;
    writeProfileStore(store);
    return { removedCount: before - remaining.length, memories: remaining };
  },

  // Explicit voice/text memory commands ("remember that ...", "yaad rakhna ...", "forget ...", "bhool jao ...")
  processExplicitMemoryCommand(userText = '') {
    const trimmed = String(userText || '').trim();
    if (!trimmed) return null;

    const rememberMatch = trimmed.match(
      /^(?:please\s+)?(?:remember(?:\s+that)?|yaad\s+rakhna(?:\s+ki)?)\s+([\s\S]+)$/i
    );
    if (rememberMatch?.[1]) {
      const res = this.addMemory({ fact: rememberMatch[1].trim() });
      return { action: 'remember', ...res };
    }

    const forgetMatch = trimmed.match(
      /^(?:please\s+)?(?:forget(?:\s+about|\s+that)?|bhool\s+jao(?:\s+ki)?)\s+([\s\S]+)$/i
    );
    if (forgetMatch?.[1]) {
      const target = forgetMatch[1].trim();
      const res = this.forgetMatchingMemory(target);
      return { action: 'forget', query: target, ...res };
    }

    return null;
  },

  // Lightweight automatic extraction from natural statements (preferences, stack, projects)
  extractImplicitMemories(userText = '') {
    const trimmed = String(userText || '').trim();
    if (!trimmed || trimmed.length < 10 || trimmed.length > 240 || trimmed.endsWith('?')) {
      return [];
    }

    const patterns = [
      { category: 'personal_note', regex: /\b(?:my\s+name\s+is|call\s+me|mera\s+naam)\s+([\p{L}\s]{2,32})/iu },
      { category: 'preference', regex: /\b(?:i\s+(?:always\s+)?prefer|i\s+like\s+to\s+use|mujhe\s+.+?\s+pasand\s+hai)\b([^.!?\n]{4,90})/i },
      { category: 'stack', regex: /\b(?:my\s+tech\s+stack\s+is|i\s+work\s+with|we\s+use|i\s+use)\s+([^.!?\n]{3,90})/i },
      { category: 'project', regex: /\b(?:i\s+am\s+building|i'm\s+building|my\s+(?:current\s+)?project\s+is|working\s+on)\s+([^.!?\n]{4,90})/i },
    ];

    const added = [];
    for (const rule of patterns) {
      const match = trimmed.match(rule.regex);
      if (match) {
        const snippet = sanitizeMemoryText(match[0].trim());
        if (snippet.length >= 10 && !hasRedactedCredential(snippet)) {
          const saved = this.addMemory({ category: rule.category, fact: snippet });
          if (saved.ok && !saved.duplicate) added.push(saved.entry);
        }
      }
    }
    return added;
  },

  // Tier 1: Rolling 8-message verbatim window + 4-bullet summary of earlier turns
  getSessionSummary(sessionId = null) {
    const data = readJson(SESSION_SUMMARY_KEY, null);
    if (!data) return '';
    if (sessionId && data.sessionId && data.sessionId !== sessionId) return '';
    return typeof data.sessionSummary === 'string' ? data.sessionSummary : '';
  },

  buildRollingWindowAndSummary(messages = [], sessionId = 'default') {
    const safeList = Array.isArray(messages) ? messages : [];
    const rollingWindow = safeList.slice(-8);
    const earlier = safeList.slice(0, Math.max(0, safeList.length - 8));

    if (earlier.length === 0) {
      return { rollingWindow, sessionSummary: this.getSessionSummary(sessionId) };
    }

    const userTurns = earlier.filter((m) => m.role === 'user' && m.text);
    const jarvisTurns = earlier.filter((m) => m.role !== 'user' && m.text);
    const bullets = [];

    for (let i = Math.max(0, userTurns.length - 4); i < userTurns.length; i++) {
      const q = sanitizeMemoryText(userTurns[i].text).slice(0, 95);
      const replyPreview = jarvisTurns[i]?.text
        ? ` -> ${sanitizeMemoryText(jarvisTurns[i].text).slice(0, 85)}`
        : '';
      bullets.push(`• User discussed "${q}"${replyPreview}`);
    }

    const summary = bullets.slice(-4).join('\n');
    writeJson(SESSION_SUMMARY_KEY, {
      sessionId,
      bullets: bullets.slice(-4),
      sessionSummary: summary,
      updatedAt: new Date().toISOString(),
    });

    return { rollingWindow, sessionSummary: summary };
  },

  clearSessionSummary() {
    writeJson(SESSION_SUMMARY_KEY, { sessionId: null, bullets: [], sessionSummary: '', updatedAt: null });
  },

  // Tier 3: Active Artifact Reference
  getActiveArtifact() {
    return readProfileStore().lastGeneratedArtifact;
  },

  setActiveArtifact(artifact) {
    const store = readProfileStore();
    if (!artifact || !artifact.content) {
      store.lastGeneratedArtifact = null;
      writeProfileStore(store);
      return null;
    }

    const cleanArtifact = {
      filename: artifact.filename || 'untitled.txt',
      language: artifact.language || 'text',
      content: String(artifact.content).slice(0, 12000),
      topic: sanitizeMemoryText(artifact.topic || ''),
      timestamp: artifact.timestamp || new Date().toISOString(),
    };
    store.lastGeneratedArtifact = cleanArtifact;
    writeProfileStore(store);
    return cleanArtifact;
  },

  extractArtifactFromTurn(replyText = '', panels = [], userPrompt = '') {
    if (Array.isArray(panels)) {
      const codePanel = panels.find((p) => p?.codePreview || p?.category === 'code' || p?.filename);
      if (codePanel) {
        return this.setActiveArtifact({
          filename: codePanel.filename || `${(codePanel.title || 'snippet').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}.txt`,
          language: codePanel.language || 'text',
          content: codePanel.codePreview || codePanel.text || '',
          topic: codePanel.title || userPrompt,
        });
      }
    }

    const fenceMatch = String(replyText || '').match(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/);
    if (fenceMatch && fenceMatch[2]?.trim()) {
      const lang = (fenceMatch[1] || 'txt').toLowerCase();
      return this.setActiveArtifact({
        filename: `artifact.${lang === 'python' ? 'py' : lang === 'javascript' ? 'js' : lang}`,
        language: lang,
        content: fenceMatch[2].trim(),
        topic: userPrompt,
      });
    }

    return null;
  },

  // Guest active cockpit persistence (survives page refresh while logged out)
  saveGuestActiveSession({ id, messages = [], cards = [] }) {
    writeJson(GUEST_SESSION_KEY, {
      id,
      messages: Array.isArray(messages) ? messages.slice(-40) : [],
      cards: Array.isArray(cards) ? cards.slice(0, 6) : [],
      updatedAt: new Date().toISOString(),
    });
  },

  loadGuestActiveSession() {
    const data = readJson(GUEST_SESSION_KEY, null);
    if (!data || !Array.isArray(data.messages) || data.messages.length === 0) return null;
    return data;
  },

  clearGuestActiveSession() {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(GUEST_SESSION_KEY);
    }
  },

  // Best-effort optional Supabase sync for authenticated users
  async syncMemoriesToSupabase({ userId, isLoggedIn }) {
    if (!isLoggedIn || !isSupabaseConfigured || !supabase || !userId || userId === 'guest') return;
    try {
      const memories = this.getMemories();
      await supabase
        .from('user_preferences')
        .upsert({ user_id: userId, custom_memories: memories }, { onConflict: 'user_id' });
    } catch {
      // Non-fatal if schema omits optional custom_memories column; localStorage remains source of truth
    }
  },
};
