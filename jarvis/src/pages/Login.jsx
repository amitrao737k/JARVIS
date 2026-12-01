import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import JarvisLogo from '../component/JarvisLogo';
import { useAuth } from '../context/useAuth';
import { supabase } from '../lib/supabaseClient';

// [FULLSTACK-WIRE]: Real Supabase password sign-in with validation, loading state, and redirect
export default function Login() {
  const navigate = useNavigate();
  const { signIn, isLoggedIn, isConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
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

    if (!email.trim() || !password.trim()) {
      setNotice({
        text: 'Please provide both your email address and password.',
        isError: true,
      });
      return;
    }

    setSubmitting(true);
    try {
      await signIn({ email: email.trim(), password });
      navigate('/', { replace: true });
    } catch (err) {
      setNotice({
        text: err.message || 'Sign-in failed. Please verify your credentials.',
        isError: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!isConfigured || !supabase) {
      setNotice({
        text: 'Configure Supabase environment variables first to use password reset.',
        isError: true,
      });
      return;
    }
    if (!email.trim()) {
      setNotice({
        text: 'Enter your email address above first so we can send a reset link.',
        isError: true,
      });
      return;
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/accounts`,
      });
      if (error) throw error;
      setNotice({
        text: `Password reset email sent to ${email.trim()}.`,
        isError: false,
      });
    } catch (err) {
      setNotice({
        text: err.message || 'Could not send reset email.',
        isError: true,
      });
    }
  };

  return (
    <main className="w-full min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 sm:p-6 font-sans bg-[#080808]">
      <div className="w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-7 sm:p-8 shadow-2xl">
        
        {/* Brand Core */}
        <div className="flex flex-col items-center text-center mb-7">
          <JarvisLogo className="w-9 h-9 mb-3" />
          <h1 className="text-lg font-semibold text-[#F5F5F5] tracking-tight">
            Welcome back
          </h1>
          <p className="text-xs text-[#A3A3A3] mt-1">
            Sign in to access your intelligence workspace.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#A3A3A3] mb-1.5">
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@organization.com"
              className="w-full bg-[#101010] border border-[#292929] focus:border-[#383838] focus:ring-1 focus:ring-[#383838] rounded-lg px-3 py-2 text-xs text-[#F5F5F5] placeholder-[#737373] outline-none transition-colors"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-[#A3A3A3]">
                Password
              </label>
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-[11px] text-[#737373] hover:text-[#A3A3A3] transition-colors"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-[#101010] border border-[#292929] focus:border-[#383838] focus:ring-1 focus:ring-[#383838] rounded-lg px-3 py-2 pr-12 text-xs text-[#F5F5F5] placeholder-[#737373] outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#737373] hover:text-[#F5F5F5] tracking-wider uppercase font-medium"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-0.5">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded bg-[#101010] border-[#292929] text-[#E5484D] accent-[#E5484D] focus:ring-0 cursor-pointer"
              />
              <span className="text-xs text-[#737373]">
                Remember this session
              </span>
            </label>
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
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#292929] text-center">
          <p className="text-xs text-[#737373]">
            Don&apos;t have an account?{' '}
            <Link
              to="/Signup"
              className="text-[#F5F5F5] hover:text-white font-medium ml-1 transition-colors"
            >
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
