import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import JarvisLogo from '../component/JarvisLogo';
import { useAuth } from '../context/useAuth';

// [FULLSTACK-WIRE]: Real Supabase registration with full_name metadata, validation, loading state, and redirect
export default function Signup() {
  const navigate = useNavigate();
  const { signUp, isLoggedIn, isConfigured } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState({ text: '', isError: false });

  useEffect(() => {
    if (isLoggedIn) {
      navigate('/', { replace: true });
    }
  }, [isLoggedIn, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice({ text: '', isError: false });

    if (!fullName.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      setNotice({
        text: 'All fields are required to create an account.',
        isError: true,
      });
      return;
    }

    if (password !== confirmPassword) {
      setNotice({
        text: 'Password confirmation does not match.',
        isError: true,
      });
      return;
    }

    if (password.length < 8) {
      setNotice({
        text: 'Password must be at least 8 characters long.',
        isError: true,
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });

      if (result.needsEmailConfirmation) {
        setNotice({
          text: 'Account created. Please check your inbox to verify your email address before signing in.',
          isError: false,
        });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setNotice({
        text: err.message || 'Registration failed. Please try again.',
        isError: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="w-full min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 sm:p-6 font-sans bg-[#080808]">
      <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-7 sm:p-8 shadow-2xl">
        
        <div className="flex flex-col items-center text-center mb-7">
          <JarvisLogo className="w-9 h-9 mb-3" />
          <h1 className="text-lg font-semibold text-[#F5F5F5] tracking-tight">
            Create an account
          </h1>
          <p className="text-xs text-[#A3A3A3] mt-1">
            Initialize your personal JARVIS workspace.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Full name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Tony Stark"
              className="w-full bg-[#101010] border border-[#292929] focus:border-[#383838] focus:ring-1 focus:ring-[#383838] rounded-lg px-3 py-2 text-xs text-[#F5F5F5] placeholder-[#737373] outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tony@starkindustries.com"
              className="w-full bg-[#101010] border border-[#292929] focus:border-[#383838] focus:ring-1 focus:ring-[#383838] rounded-lg px-3 py-2 text-xs text-[#F5F5F5] placeholder-[#737373] outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full bg-[#101010] border border-[#292929] focus:border-[#383838] focus:ring-1 focus:ring-[#383838] rounded-lg px-3 py-2 pr-12 text-xs text-[#F5F5F5] placeholder-[#737373] outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#737373] hover:text-[#F5F5F5] uppercase tracking-wider font-medium"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Confirm password
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full bg-[#101010] border border-[#292929] focus:border-[#383838] focus:ring-1 focus:ring-[#383838] rounded-lg px-3 py-2 pr-12 text-xs text-[#F5F5F5] placeholder-[#737373] outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#737373] hover:text-[#F5F5F5] uppercase tracking-wider font-medium"
              >
                {showConfirm ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {notice.text && (
            <div
              className={`p-3 rounded-lg text-xs leading-relaxed ${
                notice.isError
                  ? 'border border-[#5A2326] bg-[#2A1415] text-[#F05B60]'
                  : 'border border-[#292929] bg-[#101010] text-[#A3A3A3]'
              }`}
            >
              {notice.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full py-2 px-4 rounded-lg bg-[#E5484D] hover:bg-[#F05B60] text-xs font-medium text-white transition-colors duration-200 shadow-sm mt-1 disabled:opacity-50"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#292929] text-center">
          <p className="text-xs text-[#737373]">
            Already have an account?{' '}
            <Link
              to="/Login"
              className="text-[#F5F5F5] hover:text-white font-medium ml-1 transition-colors"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
