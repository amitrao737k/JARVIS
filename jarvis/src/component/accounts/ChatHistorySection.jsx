import React, { useState } from 'react';

export default function ChatHistorySection() {
  const [saveHistory, setSaveHistory] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState('');

  const handleConfirmClear = () => {
    setIsModalOpen(false);
    setNoticeMessage('Local action recorded: Conversation purge requires backend persistence endpoints.');
  };

  return (
    <div className="w-full flex justify-center p-2 sm:p-4 font-sans">
      <div className="w-full max-w-xl bg-[#141414] border border-[#292929] rounded-xl p-6 sm:p-7 shadow-sm">
        
        <div className="pb-4 border-b border-[#292929] mb-5">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
            <h2 className="text-sm font-semibold text-[#F5F5F5] tracking-tight">
              Chat History
            </h2>
          </div>
          <p className="text-xs text-[#A3A3A3] mt-1 pl-3.5">
            Manage your conversations and history preferences.
          </p>
        </div>

        {/* Toggle */}
        <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#101010] border border-[#292929] mb-3.5">
          <div>
            <p className="text-xs font-medium text-[#F5F5F5]">Save Chat History</p>
            <p className="text-[11px] text-[#737373] mt-0.5">Retain conversation logs across sessions</p>
          </div>
          <button
            type="button"
            onClick={() => setSaveHistory(!saveHistory)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              saveHistory ? 'bg-[#E5484D]' : 'bg-[#292929]'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                saveHistory ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Wipe Action */}
        <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#101010] border border-[#292929] mb-4">
          <div>
            <p className="text-xs font-medium text-[#F5F5F5]">Clear Conversations</p>
            <p className="text-[11px] text-[#737373] mt-0.5">Purge cached assistant dialogues</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNoticeMessage('');
              setIsModalOpen(true);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#383838] bg-[#141414] hover:border-[#E5484D]/50 hover:text-[#F5F5F5] text-xs font-medium text-[#A3A3A3] transition-colors"
          >
            Clear All
          </button>
        </div>

        {noticeMessage && (
          <div className="p-3 mb-4 rounded-lg bg-[#101010] border border-[#292929] text-xs text-[#A3A3A3] leading-relaxed">
            {noticeMessage}
          </div>
        )}

        <div className="pt-3 border-t border-[#292929] text-[11px] text-[#737373]">
          Conversations will sync permanently after backend integration.
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans">
          <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-[#F5F5F5] mb-2">
              Clear All Conversations
            </h3>
            <p className="text-xs text-[#A3A3A3] leading-relaxed mb-3">
              Are you sure you want to delete all saved conversations?
            </p>
            <div className="p-2.5 mb-4 rounded-lg bg-[#2A1415] border border-[#5A2326] text-[11px] text-[#F05B60]">
              Warning: This action cannot be reversed once confirmed.
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg shadow-sm"
              >
                Clear History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}