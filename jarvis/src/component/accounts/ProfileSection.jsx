import React, { useState } from 'react';

export default function ProfileSection() {
  const [profile, setProfile] = useState({
    name: 'Amit Surendra Rao',
    email: 'amit.rao@internal.net',
    role: 'Lead Architect',
    timezone: 'Asia/Kolkata (IST)',
  });

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState({ ...profile });

  const handleSave = (e) => {
    e.preventDefault();
    setProfile({ ...draft });
    setIsEditing(false);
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
            onClick={() => {
              setDraft({ ...profile });
              setIsEditing(true);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#383838] bg-[#101010] hover:bg-[#181818] text-xs font-medium text-[#F5F5F5] transition-colors"
          >
            Edit Profile
          </button>
        </div>

        {/* Profile Card View */}
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 rounded-full bg-[#101010] border border-[#292929] flex items-center justify-center text-sm font-semibold text-[#F5F5F5] shrink-0">
            AR
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-[#F5F5F5]">{profile.name}</h3>
            <p className="text-xs text-[#A3A3A3]">{profile.email}</p>
            <div className="flex items-center gap-2 pt-1 text-[11px] text-[#737373]">
              <span>{profile.role}</span>
              <span className="w-1 h-1 rounded-full bg-[#383838]"></span>
              <span>{profile.timezone}</span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[#292929] flex items-center justify-between text-[11px] text-[#737373]">
          <span>Status: Verified Agent</span>
          <span className="text-[#A3A3A3]">Local Session</span>
        </div>
      </div>

      {/* Edit Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans">
          <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-[#F5F5F5] mb-1">
              Edit Profile
            </h3>
            <p className="text-xs text-[#737373] mb-4">
              Update your local agent details.
            </p>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">Full name</label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full bg-[#101010] border border-[#292929] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] outline-none focus:border-[#383838]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">Email</label>
                <input
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  className="w-full bg-[#101010] border border-[#292929] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] outline-none focus:border-[#383838]"
                />
              </div>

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
                  className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg shadow-sm"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}