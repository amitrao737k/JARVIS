import { useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './component/Navbar';
import Footer from './component/Footer';
import ParticleField from './component/ParticleField';
import Home from './pages/Home';
import Accounts from './pages/Accounts';
import History from './pages/History';
import Login from './pages/Login';
import Signup from './pages/Signup';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';

// [FULLSTACK-WIRE]: Route guard redirecting unauthenticated guests away from /accounts to /Login
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="relative z-10 w-full min-h-[calc(100vh-8rem)] flex items-center justify-center text-xs text-[#A3A3A3] font-sans">
        Verifying session...
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/Login" replace />;
  }

  return children;
}

function AppShell() {
  const { isConfigured, isLoggedIn, profile, user, preferences, signOut } = useAuth();
  const location = useLocation();

  // [HUD-POLISH]: Global 3D particle state lifted to AppShell (Orb removed; default shape is 'auto')
  const [aiMode, setAiMode] = useState(() =>
    Boolean(location.state?.conversation || location.state?.conversationId)
  );
  const [assistantState, setAssistantState] = useState('idle');
  const [selectedShape, setSelectedShape] = useState('auto');
  const [autoShapeHint, setAutoShapeHint] = useState(null);
  // [JARVIS-V2-COCKPIT]: Live voice audioLevel (0.0-1.0) synchronizing ParticleField pulses + clean full-screen cockpit mode
  const [audioLevel, setAudioLevel] = useState(0);

  const theme = preferences?.theme === 'light' ? 'light' : 'dark';
  const isHomeWorkspace = location.pathname === '/' && aiMode;

  return (
    <div className="relative flex min-h-screen flex-col transition-colors duration-300">
      {/* [HUD-POLISH]: Unified full-screen 3D Particle Dot engine across all pages */}
      <ParticleField
        state={location.pathname === '/' ? assistantState : 'idle'}
        shape={selectedShape}
        autoShapeHint={autoShapeHint}
        theme={theme}
        audioLevel={location.pathname === '/' && aiMode ? audioLevel : 0}
      />

      {!isHomeWorkspace && (
        <Navbar
          isLoggedIn={isLoggedIn}
          user={profile ? { ...profile, name: profile.displayName } : null}
          onLogout={signOut}
          selectedShape={selectedShape}
          onSelectShape={setSelectedShape}
        />
      )}

      {/* [FULLSTACK-WIRE]: Clear non-crashing setup banner when Supabase env vars are not yet configured */}
      {!isConfigured && !isHomeWorkspace && (
        <div className="relative z-20 border-b border-[#5A2326] bg-[#2A1415]/90 px-4 py-2 text-center text-xs text-[#F05B60] font-sans backdrop-blur-md">
          Supabase is not configured yet. Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to <code className="font-mono">jarvis/.env</code> to enable cloud auth &amp; persistence. Guest mode remains active.
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col">
        <Routes>
          <Route
            path="/"
            element={
              <Home
                isLoggedIn={isLoggedIn}
                user={profile ? { ...profile, id: user?.id, name: profile.displayName } : null}
                preferences={preferences}
                aiMode={aiMode}
                setAiMode={setAiMode}
                assistantState={assistantState}
                setAssistantState={setAssistantState}
                selectedShape={selectedShape}
                autoShapeHint={autoShapeHint}
                setAutoShapeHint={setAutoShapeHint}
                setAudioLevel={setAudioLevel}
              />
            }
          />
          <Route
            path="/accounts"
            element={
              <ProtectedRoute>
                <Accounts
                  isLoggedIn={isLoggedIn}
                  user={profile ? { ...profile, id: user?.id, name: profile.displayName } : null}
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/History"
            element={
              <History
                isLoggedIn={isLoggedIn}
                user={profile ? { ...profile, id: user?.id, name: profile.displayName } : null}
              />
            }
          />
          <Route path="/Login" element={<Login />} />
          <Route path="/Signup" element={<Signup />} />
        </Routes>
      </div>

      {!isHomeWorkspace && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
