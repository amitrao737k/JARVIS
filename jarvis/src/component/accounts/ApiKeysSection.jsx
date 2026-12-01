import { useState, useEffect } from 'react';
import { useAuth } from '../../context/useAuth';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

const PROVIDERS = [
  { id: 'gemini', label: 'Google Gemini', desc: 'Optional personal Gemini API key override', placeholder: 'AIza...' },
  { id: 'elevenlabs', label: 'ElevenLabs Voice', desc: 'Optional ultra-natural neural voice synthesis', placeholder: 'sk_...' },
  { id: 'openai', label: 'OpenAI Engine', desc: 'Optional secondary GPT model connector', placeholder: 'sk-...' },
];

// [FULLSTACK-WIRE]: ApiKeysSection connected to Express /api/keys routes with JWT auth and masked status only
export default function ApiKeysSection() {
  const { session } = useAuth();
  const [keysStatus, setKeysStatus] = useState({});
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [activeProvider, setActiveProvider] = useState(null);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ text: '', isError: false });

  useEffect(() => {
    const token = session?.access_token;
    if (!token) return undefined;

    let active = true;
    fetch(`${API_URL}/api/keys/status`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return null;
        const data = await res.json();
        return res.ok ? data?.keys : null;
      })
      .then((keys) => {
        if (active && keys) setKeysStatus(keys);
      })
      .catch(() => {
        // Non-fatal: vault status stays at default Not Connected if server is unreachable
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });

    return () => {
      active = false;
    };
  }, [session?.access_token]);

  const openModal = (provider) => {
    setActiveProvider(provider);
    setApiKey('');
    setShowKey(false);
    setFeedback({ text: '', isError: false });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!activeProvider) return;
    if (!apiKey.trim() || apiKey.trim().length < 8) {
      setFeedback({ text: 'API credential must be at least 8 characters.', isError: true });
      return;
    }
    if (!session?.access_token) {
      setFeedback({ text: 'Active session required to store API keys.', isError: true });
      return;
    }

    setSaving(true);
    setFeedback({ text: '', isError: false });
    try {
      const res = await fetch(`${API_URL}/api/keys`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ provider: activeProvider.id, apiKey: apiKey.trim() }),
      });

      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : {};
      if (!res.ok) {
        throw new Error(data.error || `Failed to store key (${res.status})`);
      }

      if (data.key) {
        setKeysStatus((prev) => ({ ...prev, [activeProvider.id]: data.key }));
      }
      setApiKey('');
      setActiveProvider(null);
    } catch (err) {
      setFeedback({ text: err.message || 'Could not save API key.', isError: true });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (providerId) => {
    if (!session?.access_token) return;
    try {
      const res = await fetch(`${API_URL}/api/keys/${providerId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : {};
      if (res.ok && data.key) {
        setKeysStatus((prev) => ({ ...prev, [providerId]: data.key }));
      }
    } catch {
      // Ignore transient error
    }
  };

  return (
    <div className="w-full flex justify-center p-2 sm:p-4 font-sans">
      <div className="w-full max-w-xl bg-[#141414] border border-[#292929] rounded-xl p-6 sm:p-7 shadow-sm">
        
        <div className="pb-4 border-b border-[#292929] mb-5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
              <h2 className="text-sm font-semibold text-[#F5F5F5] tracking-tight">
                API Keys & Integrations
              </h2>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1 pl-3.5">
              Encrypted backend vault for optional AI service keys.
            </p>
          </div>
          {loadingStatus && (
            <span className="text-[10px] font-mono text-[#737373]">Syncing...</span>
          )}
        </div>

        <div className="space-y-3 mb-4">
          {PROVIDERS.map((provider) => {
            const status = keysStatus[provider.id];
            const isConnected = Boolean(status?.connected);
            return (
              <div
                key={provider.id}
                className="flex items-center justify-between p-3.5 rounded-lg bg-[#101010] border border-[#292929] gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-medium text-[#F5F5F5]">{provider.label}</span>
                    {isConnected ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        Connected {status.hint || ''}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#141414] text-[#A3A3A3] border border-[#292929]">
                        Not Connected
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#737373] mt-0.5">{provider.desc}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isConnected && (
                    <button
                      type="button"
                      onClick={() => handleRemove(provider.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#5A2326] bg-[#2A1415] hover:bg-[#3A1B1D] text-[11px] font-medium text-[#F05B60] transition-colors"
                    >
                      Remove
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openModal(provider)}
                    className="px-3 py-1.5 rounded-lg border border-[#383838] bg-[#141414] hover:bg-[#181818] text-xs font-medium text-[#F5F5F5] transition-colors"
                  >
                    {isConnected ? 'Update' : 'Configure'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-[#292929] text-[11px] text-[#737373]">
          Keys are encrypted server-side and never returned in raw form to the browser.
        </div>
      </div>

      {activeProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans animate-fade-in">
          <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-[#F5F5F5] mb-1">
              Configure {activeProvider.label}
            </h3>
            <p className="text-xs text-[#737373] mb-4">
              Enter your secret token to store it encrypted in the vault.
            </p>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">API Key</label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={activeProvider.placeholder}
                    className="w-full bg-[#101010] border border-[#292929] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] outline-none focus:border-[#383838] pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#737373] hover:text-[#F5F5F5] uppercase font-medium"
                  >
                    {showKey ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#101010] border border-[#292929] text-[11px] text-[#737373] leading-relaxed">
                Security notice: Your key is encrypted via AES-256-GCM before database storage. Only the last 4 characters are shown afterward.
              </div>

              {feedback.text && (
                <div
                  className={`p-2.5 rounded-lg text-xs leading-relaxed ${
                    feedback.isError
                      ? 'bg-[#2A1415] border border-[#5A2326] text-[#F05B60]'
                      : 'bg-[#101010] border border-[#292929] text-[#A3A3A3]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setActiveProvider(null)}
                  className="px-3 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg shadow-sm disabled:opacity-50"
                >
                  {saving ? 'Encrypting...' : 'Save Key'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
