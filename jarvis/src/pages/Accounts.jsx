import ProfileSection from '../component/accounts/ProfileSection';
import SecuritySection from '../component/accounts/SecuritySection';
import ChatHistorySection from '../component/accounts/ChatHistorySection';
import ApiKeysSection from '../component/accounts/ApiKeysSection';
import PreferencesSection from '../component/accounts/PreferencesSection';

export default function Accounts({ isLoggedIn = false, user = null }) {
  return (
    <main className="w-full min-h-[calc(100vh-8rem)] py-10 px-4 sm:px-6 bg-[#080808] font-sans">
      <div className="max-w-xl mx-auto space-y-4">
        <ProfileSection />
        <SecuritySection />
        {/* [STABILITY-FIX]: Pass auth state and user to ChatHistorySection for scoped history clearing */}
        <ChatHistorySection isLoggedIn={isLoggedIn} user={user} />
        <ApiKeysSection />
        <PreferencesSection />
      </div>
    </main>
  );
}
