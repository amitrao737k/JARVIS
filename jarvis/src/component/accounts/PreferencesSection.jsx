import { useState } from 'react';
import { useAuth } from '../../context/useAuth';

// [FULLSTACK-WIRE]: PreferencesSection persisted to Supabase user_preferences and synced with voice/language defaults
export default function PreferencesSection() {
  const { preferences, updatePreferences } = useAuth();
  const [savingKey, setSavingKey] = useState('');
  const [notice, setNotice] = useState('');

  const theme = preferences?.theme || 'dark';
  const voiceEnabled = preferences?.voice_enabled ?? true;
  const notifications = preferences?.notifications ?? true;
  const language = preferences?.language || 'en';

  const handleUpdate = async (key, updates, label) => {
    setSavingKey(key);
    setNotice('');
    try {
      await updatePreferences(updates);
      setNotice(`${label} saved to your account preferences.`);
    } catch (err) {
      setNotice(err.message || 'Could not save preference.');
    } finally {
      setSavingKey('');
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
                Preferences
              </h2>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1 pl-3.5">
              Customize your JARVIS experience.
            </p>
          </div>
          {savingKey && (
            <span className="text-[10px] font-mono text-[#737373]">Saving...</span>
          )}
        </div>

        <div className="space-y-4 mb-4">
          {/* Theme Selector */}
          <div className="p-3.5 rounded-lg bg-[#101010] border border-[#292929]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs font-medium text-[#F5F5F5]">Appearance</p>
                <p className="text-[11px] text-[#737373]">Interface visual tone</p>
              </div>
              <span className="text-[10px] uppercase font-semibold text-[#A3A3A3] bg-[#141414] px-2 py-0.5 rounded border border-[#292929]">
                {theme}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleUpdate('theme', { theme: 'dark' }, 'Dark appearance')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors border ${
                  theme === 'dark'
                    ? 'bg-[#181818] text-[#F5F5F5] border-[#383838]'
                    : 'bg-[#141414] text-[#737373] border-[#292929] hover:text-[#A3A3A3]'
                }`}
              >
                Dark
              </button>
              <button
                type="button"
                onClick={() => handleUpdate('theme', { theme: 'light' }, 'Light preference')}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors border ${
                  theme === 'light'
                    ? 'bg-[#181818] text-[#F5F5F5] border-[#383838]'
                    : 'bg-[#141414] text-[#737373] border-[#292929] hover:text-[#A3A3A3]'
                }`}
              >
                Light
              </button>
            </div>
          </div>

          {/* Voice Response Toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#101010] border border-[#292929]">
            <div>
              <p className="text-xs font-medium text-[#F5F5F5]">Voice Responses</p>
              <p className="text-[11px] text-[#737373] mt-0.5">Speak JARVIS replies aloud automatically</p>
            </div>
            <button
              type="button"
              onClick={() =>
                handleUpdate('voice_enabled', { voice_enabled: !voiceEnabled }, 'Voice playback preference')
              }
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                voiceEnabled ? 'bg-[#E5484D]' : 'bg-[#292929]'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                  voiceEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Notifications Toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#101010] border border-[#292929]">
            <div>
              <p className="text-xs font-medium text-[#F5F5F5]">Notifications</p>
              <p className="text-[11px] text-[#737373] mt-0.5">Desktop and audio notifications</p>
            </div>
            <button
              type="button"
              onClick={() =>
                handleUpdate('notifications', { notifications: !notifications }, 'Notification preference')
              }
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                notifications ? 'bg-[#E5484D]' : 'bg-[#292929]'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                  notifications ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Language Selector */}
          <div className="p-3.5 rounded-lg bg-[#101010] border border-[#292929]">
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="language-select" className="text-xs font-medium text-[#F5F5F5]">
                Default Assistant Language
              </label>
            </div>
            <div className="relative">
              <select
                id="language-select"
                value={language}
                onChange={(e) =>
                  handleUpdate('language', { language: e.target.value }, 'Default language')
                }
                className="w-full bg-[#141414] border border-[#292929] focus:border-[#383838] rounded-lg px-3 py-2 text-xs text-[#F5F5F5] outline-none appearance-none cursor-pointer pr-8"
              >
                <option value="en" className="bg-[#141414]">English (India / Global)</option>
                <option value="hi" className="bg-[#141414]">हिन्दी (Hindi)</option>
                <option value="mr" className="bg-[#141414]">मराठी (Marathi)</option>
              </select>
              <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#737373]">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {notice && (
          <div className="p-2.5 mb-3 rounded-lg bg-[#101010] border border-[#292929] text-[11px] text-[#A3A3A3]">
            {notice}
          </div>
        )}

        <div className="pt-3 border-t border-[#292929] text-[11px] text-[#737373]">
          Language and voice preferences automatically apply to JARVIS speech synthesis & mic capture.
        </div>
      </div>
    </div>
  );
}
