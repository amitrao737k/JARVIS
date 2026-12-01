// [FULLSTACK-WIRE]: Navbar wired to real AuthContext signOut and dynamic user profile initials
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import JarvisLogo from './JarvisLogo';

export default function Navbar({ isLoggedIn, user, onLogout }) {
  const [openMobileMenu, setOpenMobileMenu] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const links = [
    { name: 'Home', path: '/' },
    { name: 'History', path: '/History' },
    { name: 'Account', path: '/accounts' },
  ];

  const confirmLogout = async () => {
    setSigningOut(true);
    try {
      if (onLogout) await onLogout();
      setShowLogoutModal(false);
      navigate('/Login');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      <nav className="relative z-30 border-b border-[#292929] bg-[#080808]/90 backdrop-blur-md font-sans">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-3.5">
          {/* Logo & Brand Identity */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <JarvisLogo className="w-6 h-6 transition-transform duration-300 group-hover:scale-105" />
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-wider text-[#F5F5F5] uppercase">
                JARVIS
              </span>
              <span className="w-1 h-1 rounded-full bg-[#E5484D]"></span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <ul className="hidden md:flex items-center gap-1 bg-[#101010] border border-[#292929] rounded-full px-3 py-1">
            {links.map((link) => {
              const isActive = location.pathname.toLowerCase() === link.path.toLowerCase();
              return (
                <li key={link.name}>
                  <Link
                    to={link.path}
                    className={`relative px-4 py-1.5 text-xs font-medium rounded-full transition-all duration-200 ${
                      isActive
                        ? 'text-[#F5F5F5] bg-[#141414] shadow-sm'
                        : 'text-[#A3A3A3] hover:text-[#F5F5F5]'
                    }`}
                  >
                    {link.name}
                    {isActive && (
                      <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-3 h-0.5 bg-[#E5484D] rounded-full"></span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Right Action Controls */}
          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <div className="flex items-center gap-3">
                <Link
                  to="/accounts"
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#141414] border border-[#292929] hover:border-[#383838] transition-colors text-xs text-[#F5F5F5]"
                  title="View Account"
                >
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#292929] text-[#F5F5F5] font-semibold text-[10px]">
                    {user?.initials || 'AI'}
                  </span>
                  <span className="hidden sm:inline font-medium text-xs text-[#A3A3A3]">
                    {user?.name || 'Agent'}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => setShowLogoutModal(true)}
                  className="px-3.5 py-1.5 rounded-lg border border-[#383838] bg-[#141414] text-[#A3A3A3] hover:text-[#F5F5F5] hover:border-[#E5484D]/60 text-xs font-medium transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/Login"
                  className="px-4 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5] transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/Signup"
                  className="px-4 py-1.5 rounded-lg bg-[#E5484D] hover:bg-[#F05B60] text-xs font-medium text-white shadow-sm transition-all"
                >
                  Get started
                </Link>
              </div>
            )}

            {/* Mobile Menu Trigger */}
            <button
              onClick={() => setOpenMobileMenu(!openMobileMenu)}
              aria-label="Toggle menu"
              className="p-1.5 rounded-lg border border-[#292929] text-[#A3A3A3] hover:text-[#F5F5F5] md:hidden"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {openMobileMenu ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {openMobileMenu && (
          <div className="md:hidden border-t border-[#292929] bg-[#080808] px-6 py-4 space-y-2">
            {links.map((link) => (
              <Link
                key={link.name}
                to={link.path}
                onClick={() => setOpenMobileMenu(false)}
                className="block py-2 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5]"
              >
                {link.name}
              </Link>
            ))}
            <div className="pt-3 border-t border-[#292929]">
              {isLoggedIn ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpenMobileMenu(false);
                    setShowLogoutModal(true);
                  }}
                  className="w-full text-left py-1 text-xs text-[#E5484D] font-medium"
                >
                  Disconnect Session (Logout)
                </button>
              ) : (
                <div className="flex gap-4">
                  <Link
                    to="/Login"
                    onClick={() => setOpenMobileMenu(false)}
                    className="text-xs text-[#A3A3A3]"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/Signup"
                    onClick={() => setOpenMobileMenu(false)}
                    className="text-xs text-[#E5484D] font-medium"
                  >
                    Get started
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans animate-fade-in">
          <div className="relative w-full max-w-sm bg-[#141414] border border-[#292929] rounded-xl p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-2 h-2 rounded-full bg-[#E5484D]"></span>
              <h3 className="text-sm font-semibold text-[#F5F5F5] tracking-wide">
                Terminate Session
              </h3>
            </div>

            <p className="text-xs text-[#A3A3A3] my-3 leading-relaxed">
              Are you sure you want to sign out of your JARVIS session?
            </p>

            <div className="p-3 mb-5 rounded-lg bg-[#101010] border border-[#292929] text-[11px] text-[#737373] leading-relaxed">
              Your saved cloud records remain protected under your account.
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="px-3.5 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5] rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={confirmLogout}
                className="px-4 py-1.5 text-xs font-medium bg-[#E5484D] hover:bg-[#F05B60] text-white rounded-lg transition-colors shadow-sm disabled:opacity-50"
              >
                {signingOut ? 'Signing out...' : 'Logout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
