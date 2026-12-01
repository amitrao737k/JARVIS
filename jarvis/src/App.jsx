import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './component/Navbar';
import Footer from './component/Footer';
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
      <main className="w-full min-h-[calc(100vh-8rem)] flex items-center justify-center bg-[#080808] text-xs text-[#A3A3A3] font-sans">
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

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-white">
      <Navbar
        isLoggedIn={isLoggedIn}
        user={profile ? { ...profile, name: profile.displayName } : null}
        onLogout={signOut}
      />

      {/* [FULLSTACK-WIRE]: Clear non-crashing setup banner when Supabase env vars are not yet configured */}
      {!isConfigured && (
        <div className="border-b border-[#5A2326] bg-[#2A1415] px-4 py-2 text-center text-xs text-[#F05B60] font-sans">
          Supabase is not configured yet. Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to <code className="font-mono">jarvis/.env</code> to enable cloud auth & persistence. Guest mode remains active.
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            <Home
              isLoggedIn={isLoggedIn}
              user={profile ? { ...profile, id: user?.id, name: profile.displayName } : null}
              preferences={preferences}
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

      <Footer />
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
