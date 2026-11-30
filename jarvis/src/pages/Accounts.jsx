import React from 'react';
import ProfileSection from '../component/accounts/ProfileSection';
import SecuritySection from '../component/accounts/SecuritySection';
import ChatHistorySection from '../component/accounts/ChatHistorySection';
import ApiKeysSection from '../component/accounts/ApiKeysSection';
import PreferencesSection from '../component/accounts/PreferencesSection';

export default function Accounts() {
  return (
    <main className="w-full min-h-[calc(100vh-8rem)] py-10 px-4 sm:px-6 bg-[#080808] font-sans">
      <div className="max-w-xl mx-auto space-y-4">
        <ProfileSection />
        <SecuritySection />
        <ChatHistorySection />
        <ApiKeysSection />
        <PreferencesSection />
      </div>
    </main>
  );
}