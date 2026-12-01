import { useState } from 'react';
import { useAuth } from '../../context/useAuth';

// [FULLSTACK-WIRE]: ProfileSection connected to Supabase AuthContext (profiles table + user_metadata)
export default function ProfileSection() {
  const { profile, updateProfile, isLoggedIn } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ text: '', isError: false });
  const [draft, setDraft] = useState({
    full_name: '',
    role: 'Operator',
    timezone: 'Asia/Kolkata (IST)',
  });

  const openEditor = () => {
    setFeedback({ text: '', isError: false });
    setDraft({
      full_name: profile?.full_name || '',
      role: profile?.role || 'Operator',
      timezone: profile?.timezone || 'Asia/Kolkata (IST)',
    });
    setIsEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!draft.full_name.trim()) {
      setFeedback({ text: 'Full name cannot be empty.', isError: true });
      return;
    }

    setSaving(true);
    setFeedback({ text: '', isError: false });
    try {
      await updateProfile({
        full_name: draft.full_name.trim(),
        role: draft.role.trim() || 'Operator',
        timezone: draft.timezone.trim() || 'Asia/Kolkata (IST)',
      });
      setIsEditing(false);
    } catch (err) {
      setFeedback({ text: err.message || 'Failed to update profile.', isError: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full flex justify-center p-2 sm:p-4 font-sans">
      <div className="w-full max-w-xl bg-[#141414] border border-[#292929] rounded-xl p-6 sm:p-7 shadow-sm">
        
        {/* Section Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#292929] mb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
              <h2 className="text-sm font-semibold text-[#F5F5F5] tracking-tight">
                Profile Identity
              </h2>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1 pl-3.5">
              Personal credentials and workspace presence.
            </p>
          </div>
          <button
            type="button"
            onClick={openEditor}
            className="px-3 py-1.5 rounded-lg border border-[#383838] bg-[#101010] hover:bg-[#181818] text-xs font-medium text-[#F5F5F5] transition-colors"
          >
            Edit Profile
          </button>
        </div>

        {/* Profile Card View */}
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 rounded-full bg-[#101010] border border-[#292929] flex items-center justify-center text-sm font-semibold text-[#F5F5F5] shrink-0">
            {profile?.initials || 'AI'}
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-[#F5F5F5]">
              {profile?.full_name || 'Agent'}
            </h3>
            <p className="text-xs text-[#A3A3A3]">{profile?.email || ''}</p>
            <div className="flex items-center gap-2 pt-1 text-[11px] text-[#737373]">
              <span>{profile?.role || 'Operator'}</span>
              <span className="w-1 h-1 rounded-full bg-[#383838]"></span>
              <span>{profile?.timezone || 'Asia/Kolkata (IST)'}</span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[#292929] flex items-center justify-between text-[11px] text-[#737373]">
          <span>Status: {isLoggedIn ? 'Verified Cloud Agent' : 'Guest Session'}</span>
          <span className="text-[#A3A3A3]">Supabase Synced</span>
        </div>
      </div>

      {/* Edit Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans animate-fade-in">
          <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-[#F5F5F5] mb-1">
              Edit Profile
            </h3>
            <p className="text-xs text-[#737373] mb-4">
              Update your profile details synced to your account.
            </p>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">Full name</label>
                <input
                  type="text"
                  value={draft.full_name}
                  onChange={(e) => setDraft({ ...draft, full_name: e.target.value })}
                  className="w-full bg-[#101010] border border-[#292929] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] outline-none focus:border-[#383838]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">Role</label>
                <input
                  type="text"
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  placeholder="Lead Architect"
                  className="w-full bg-[#101010] border border-[#292929] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] outline-none focus:border-[#383838]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">Timezone</label>
                <input
                  type="text"
                  value={draft.timezone}
                  onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                  placeholder="Asia/Kolkata (IST)"
                  className="w-full bg-[#101010] border border-[#292929] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] outline-none focus:border-[#383838]"
                />
              </div>

              {feedback.text && (
                <div
                  className={`p-2.5 rounded-lg text-[11px] leading-relaxed ${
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
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg shadow-sm disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
