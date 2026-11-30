import React, { useState } from 'react';

export default function ApiKeysSection() {
  const [isOpen, setIsOpen] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [feedback, setFeedback] = useState({ text: '', isError: false });

  const handleSave = (e) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      setFeedback({ text: 'API credential cannot be empty.', isError: true });
      return;
    }
    setApiKey('');
    setFeedback({
      text: 'Format valid. Backend vault required to safely store and verify external tokens.',
      isError: false,
    });
  };

  return (
    <div className="w-full flex justify-center p-2 sm:p-4 font-sans">
      <div className="w-full max-w-xl bg-[#141414] border border-[#292929] rounded-xl p-6 sm:p-7 shadow-sm">
        
        <div className="pb-4 border-b border-[#292929] mb-5">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
            <h2 className="text-sm font-semibold text-[#F5F5F5] tracking-tight">
              API Keys & Integrations
            </h2>
          </div>
          <p className="text-xs text-[#A3A3A3] mt-1 pl-3.5">
            Manage the AI services connected to your JARVIS assistant.
          </p>
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#101010] border border-[#292929] mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#F5F5F5]">OpenAI Engine</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#141414] text-[#A3A3A3] border border-[#292929]">
                Not Connected
              </span>
            </div>
            <p className="text-[11px] text-[#737373] mt-0.5">GPT-4 core integration</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setApiKey('');
              setFeedback({ text: '', isError: false });
              setIsOpen(true);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#383838] bg-[#141414] hover:bg-[#181818] text-xs font-medium text-[#F5F5F5] transition-colors"
          >
            Configure
          </button>
        </div>

        <div className="pt-3 border-t border-[#292929] text-[11px] text-[#737373]">
          Production API integration will be implemented with backend services.
        </div>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans">
          <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-[#F5F5F5] mb-1">
              Configure OpenAI
            </h3>
            <p className="text-xs text-[#737373] mb-4">
              Enter your secret token to connect the model.
            </p>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">API Key</label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="sk-..."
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
                Security notice: API keys are sensitive credentials. Never publish or commit keys to public repositories.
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
                  onClick={() => setIsOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg shadow-sm"
                >
                  Save Key
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}