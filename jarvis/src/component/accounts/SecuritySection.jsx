import { useState } from 'react';
import { supabase } from '../../lib/supabaseClient';

// [FULLSTACK-WIRE]: Real password rotation via supabase.auth.updateUser({ password })
export default function SecuritySection() {
  const [isOpen, setIsOpen] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [updating, setUpdating] = useState(false);
  const [notice, setNotice] = useState({ text: '', isError: false });

  const handleUpdate = async (e) => {
    e.preventDefault();
    setNotice({ text: '', isError: false });

    if (!newPass || !confirmPass) {
      setNotice({ text: 'Both password fields are required.', isError: true });
      return;
    }

    if (newPass.length < 8) {
      setNotice({ text: 'New password must be at least 8 characters long.', isError: true });
      return;
    }

    if (newPass !== confirmPass) {
      setNotice({ text: 'Password confirmation does not match.', isError: true });
      return;
    }

    if (!supabase) {
      setNotice({ text: 'Supabase client is not configured.', isError: true });
      return;
    }

    setUpdating(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPass });
      if (error) throw error;

      setNewPass('');
      setConfirmPass('');
      setNotice({ text: 'Password updated successfully.', isError: false });
    } catch (err) {
      setNotice({
        text: err.message || 'Could not update password. Please re-authenticate and try again.',
        isError: true,
      });
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="w-full flex justify-center p-2 sm:p-4 font-sans">
      <div className="w-full max-w-xl bg-[#141414] border border-[#292929] rounded-xl p-6 sm:p-7 shadow-sm">
        
        <div className="flex items-center justify-between pb-4 border-b border-[#292929] mb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
              <h2 className="text-sm font-semibold text-[#F5F5F5] tracking-tight">
                Security & Access Keys
              </h2>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1 pl-3.5">
              Authentication settings and key protection.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNotice({ text: '', isError: false });
              setNewPass('');
              setConfirmPass('');
              setIsOpen(true);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#383838] bg-[#101010] hover:bg-[#181818] text-xs font-medium text-[#F5F5F5] transition-colors"
          >
            Change Password
          </button>
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#101010] border border-[#292929]">
          <div>
            <p className="text-xs font-medium text-[#F5F5F5]">Session Credential</p>
            <p className="text-[11px] text-[#737373] mt-0.5">Protected by Supabase Auth JWT</p>
          </div>
          <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-md">
            Active
          </span>
        </div>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans animate-fade-in">
          <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-[#F5F5F5] mb-1">Change Password</h3>
            <p className="text-xs text-[#737373] mb-4">Rotate your account access credential.</p>

            <form onSubmit={handleUpdate} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">New password</label>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full bg-[#101010] border border-[#292929] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] outline-none focus:border-[#383838]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A3A3A3] mb-1">Confirm new password</label>
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full bg-[#101010] border border-[#292929] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] outline-none focus:border-[#383838]"
                />
              </div>

              {notice.text && (
                <div
                  className={`p-2.5 rounded-lg text-[11px] leading-relaxed ${
                    notice.isError
                      ? 'bg-[#2A1415] border border-[#5A2326] text-[#F05B60]'
                      : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {notice.text}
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
                  disabled={updating}
                  className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg shadow-sm disabled:opacity-50"
                >
                  {updating ? 'Updating...' : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
