// [HUD-POLISH]: Main top Navbar with Global 3D Shape Switcher popover, Sun/Moon theme toggle, and AuthContext controls
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import JarvisLogo from './JarvisLogo';
import { useAuth } from '../context/useAuth';
import { PARTICLE_SHAPES, getShapeLabel } from '../constants/shapes';

export default function Navbar({
  isLoggedIn,
  user,
  onLogout,
  selectedShape = 'auto',
  onSelectShape,
}) {
  const [openMobileMenu, setOpenMobileMenu] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showShapeMenu, setShowShapeMenu] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const shapeMenuRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { preferences, toggleTheme } = useAuth();
  const isLight = preferences?.theme === 'light';

  const links = [
    { name: 'Home', path: '/' },
    { name: 'History', path: '/History' },
    { name: 'Account', path: '/accounts' },
  ];

  // Close Global 3D Shape Switcher on outside click or Escape
  useEffect(() => {
    if (!showShapeMenu) return undefined;
    const onPointerDown = (e) => {
      if (shapeMenuRef.current && !shapeMenuRef.current.contains(e.target)) {
        setShowShapeMenu(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowShapeMenu(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showShapeMenu]);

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

  const activeShapeText = getShapeLabel(selectedShape);

  return (
    <>
      <nav
        className={`sticky top-0 z-40 border-b backdrop-blur-xl font-sans transition-colors ${
          isLight
            ? 'border-black/10 bg-white/80 text-neutral-900'
            : 'border-white/10 bg-[#080808]/75 text-[#F5F5F5]'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 py-3 gap-2">
          {/* Logo & Brand Identity */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <JarvisLogo className="w-6 h-6 transition-transform duration-300 group-hover:scale-105" />
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-wider text-[#F5F5F5] uppercase">
                JARVIS
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]"></span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <ul className="hidden md:flex items-center gap-1 bg-[#101010] border border-[#292929] rounded-full px-2.5 py-1">
            {links.map((link) => {
              const isActive = location.pathname.toLowerCase() === link.path.toLowerCase();
              return (
                <li key={link.name}>
                  <Link
                    to={link.path}
                    className={`relative px-4 py-1 text-xs font-medium rounded-full transition-all duration-200 ${
                      isActive
                        ? 'text-[#F5F5F5] bg-[#141414] shadow-sm'
                        : 'text-[#A3A3A3] hover:text-[#F5F5F5]'
                    }`}
                  >
                    {link.name}
                    {isActive && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3 h-0.5 bg-[#E5484D] rounded-full"></span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Right Action Controls: Global 3D Shape Switcher + Sun/Moon Theme Toggle + User */}
          <div className="flex items-center gap-2">
            {/* [HUD-POLISH]: Global 3D Shape Switcher pill/popover accessible on every page */}
            <div ref={shapeMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowShapeMenu((prev) => !prev)}
                aria-expanded={showShapeMenu}
                aria-label="Select 3D Particle Shape"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium backdrop-blur-md transition-all cursor-pointer ${
                  isLight
                    ? 'border-black/10 bg-white/85 text-neutral-800 hover:border-[#E5484D]/50 shadow-sm'
                    : 'border-white/15 bg-[#141414]/80 text-[#F5F5F5] hover:border-[#E5484D]/50'
                }`}
              >
                <span className="text-[#E5484D] text-[11px]">✦</span>
                <span className="hidden sm:inline">Shape:</span>
                <span className="font-semibold max-w-[90px] truncate">{activeShapeText}</span>
                <svg className="w-3 h-3 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showShapeMenu && (
                <div
                  className={`absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-2xl z-50 animate-fade-in ${
                    isLight
                      ? 'border-black/10 bg-white/95 text-neutral-900'
                      : 'border-white/15 bg-[#111111]/95 text-[#F5F5F5]'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#292929]">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#A3A3A3]">
                      3D Particle Formation (28 + Auto)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowShapeMenu(false)}
                      className="text-xs text-[#737373] hover:text-[#F5F5F5] px-1.5"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Auto (Chat Sync) Option */}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectShape?.('auto');
                      setShowShapeMenu(false);
                    }}
                    className={`w-full mb-2.5 px-3 py-2 rounded-xl text-left text-xs font-medium border transition-all flex items-center justify-between ${
                      selectedShape === 'auto'
                        ? 'bg-[#E5484D] text-white border-[#E5484D] shadow-sm'
                        : isLight
                        ? 'bg-neutral-100 text-neutral-800 border-neutral-200 hover:border-[#E5484D]/50'
                        : 'bg-[#181818] text-[#F5F5F5] border-white/10 hover:border-[#E5484D]/50'
                    }`}
                  >
                    <span>✦ Auto (Chat Sync)</span>
                    <span className="text-[10px] opacity-80 font-mono">Context-Driven</span>
                  </button>

                  {/* 28 Shapes Compact Grid */}
                  <div className="grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
                    {PARTICLE_SHAPES.map((item) => {
                      const active = selectedShape === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectShape?.(item.id);
                            setShowShapeMenu(false);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-left text-[11px] font-medium border transition-colors truncate ${
                            active
                              ? 'bg-[#E5484D] text-white border-[#E5484D]'
                              : isLight
                              ? 'bg-neutral-50 text-neutral-700 border-neutral-200/80 hover:bg-neutral-100 hover:text-neutral-900'
                              : 'bg-[#181818]/70 text-[#A3A3A3] border-white/5 hover:text-white hover:border-white/20'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
              title={isLight ? 'Switch to Obsidian Dark' : 'Switch to Clean White'}
              className={`p-2 rounded-full border transition-colors ${
                isLight
                  ? 'border-black/10 bg-white/85 text-neutral-700 hover:text-neutral-900'
                  : 'border-[#292929] bg-[#141414] text-[#A3A3A3] hover:text-[#F5F5F5]'
              }`}
            >
              {isLight ? (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              )}
            </button>

            {isLoggedIn ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/accounts"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-[#141414] border border-[#292929] hover:border-[#383838] transition-colors text-xs text-[#F5F5F5]"
                  title="View Account"
                >
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#E5484D] text-white font-semibold text-[10px]">
                    {user?.initials || 'AI'}
                  </span>
                  <span className="hidden sm:inline font-medium text-xs text-[#A3A3A3]">
                    {user?.name || 'Agent'}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => setShowLogoutModal(true)}
                  className="hidden sm:inline-flex px-3 py-1.5 rounded-lg border border-[#383838] bg-[#141414] text-[#A3A3A3] hover:text-[#F5F5F5] hover:border-[#E5484D]/60 text-xs font-medium transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/Login"
                  className="px-3 py-1.5 text-xs font-medium text-[#A3A3A3] hover:text-[#F5F5F5] transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/Signup"
                  className="px-3.5 py-1.5 rounded-lg bg-[#E5484D] hover:bg-[#F05B60] text-xs font-medium text-white shadow-sm transition-all"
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
          <div className="md:hidden border-t border-[#292929] bg-[#141414] px-6 py-4 space-y-2">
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
