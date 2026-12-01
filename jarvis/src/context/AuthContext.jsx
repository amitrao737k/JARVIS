import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { AuthContext } from './useAuth';

const THEME_STORAGE_KEY = 'jarvis_theme_v1';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

const DEFAULT_PREFERENCES = {
  theme: getInitialTheme(),
  notifications: true,
  voice_enabled: true,
  language: 'en',
  save_history: true,
};

function computeInitials(name, email) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

// [FULLSTACK-WIRE]: Real Supabase AuthProvider managing session, profiles, and user_preferences across all pages
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(() => isSupabaseConfigured);

  // [FINAL-HUD]: Synchronize theme class (.theme-light / .theme-dark) on <html> and persist locally
  useEffect(() => {
    const activeTheme = preferences?.theme === 'light' ? 'light' : 'dark';
    const root = document.documentElement;
    root.classList.remove('theme-light', 'theme-dark');
    root.classList.add(activeTheme === 'light' ? 'theme-light' : 'theme-dark');
    root.dataset.theme = activeTheme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, activeTheme);
    } catch {
      // ignore storage errors
    }
  }, [preferences?.theme]);

  const loadUserRecords = useCallback(async (authUser) => {
    if (!supabase || !authUser) {
      setProfile(null);
      setPreferences(DEFAULT_PREFERENCES);
      return;
    }

    const fallbackFullName =
      authUser.user_metadata?.full_name ||
      authUser.email?.split('@')[0] ||
      'JARVIS Agent';

    const fallbackProfile = {
      id: authUser.id,
      full_name: fallbackFullName,
      email: authUser.email || '',
      role: authUser.user_metadata?.role || 'Operator',
      timezone: authUser.user_metadata?.timezone || 'Asia/Kolkata (IST)',
    };

    try {
      const [{ data: profileRow, error: profileErr }, { data: prefRow, error: prefErr }] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
          supabase.from('user_preferences').select('*').eq('user_id', authUser.id).maybeSingle(),
        ]);

      if (!profileErr && profileRow) {
        setProfile({
          ...fallbackProfile,
          ...profileRow,
          email: profileRow.email || authUser.email || '',
        });
      } else {
        setProfile(fallbackProfile);
        if (!profileErr && !profileRow) {
          await supabase.from('profiles').upsert(fallbackProfile, { onConflict: 'id' });
        }
      }

      if (!prefErr && prefRow) {
        setPreferences({ ...DEFAULT_PREFERENCES, ...prefRow });
      } else {
        setPreferences(DEFAULT_PREFERENCES);
        if (!prefErr && !prefRow) {
          await supabase
            .from('user_preferences')
            .upsert({ user_id: authUser.id, ...DEFAULT_PREFERENCES }, { onConflict: 'user_id' });
        }
      }
    } catch (err) {
      console.warn('[FULLSTACK-WIRE]: Could not load profile/preferences from Supabase:', err.message);
      setProfile(fallbackProfile);
      setPreferences(DEFAULT_PREFERENCES);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const currentSession = data?.session || null;
        setSession(currentSession);
        setUser(currentSession?.user || null);
        if (currentSession?.user) {
          return loadUserRecords(currentSession.user);
        }
        return null;
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession || null);
      setUser(nextSession?.user || null);
      if (nextSession?.user) {
        loadUserRecords(nextSession.user);
      } else {
        setProfile(null);
        setPreferences(DEFAULT_PREFERENCES);
      }
    });

    return () => {
      active = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [loadUserRecords]);

  // [FULLSTACK-WIRE]: Sign in with email and password
  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in jarvis/.env.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data?.user) {
      await loadUserRecords(data.user);
    }
    return data;
  }, [loadUserRecords]);

  // [FULLSTACK-WIRE]: Register new account with full_name metadata and bootstrap profile/preferences
  const signUp = useCallback(async ({ fullName, email, password }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in jarvis/.env.');
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    });
    if (error) throw error;

    if (data?.session?.user) {
      await loadUserRecords(data.session.user);
    }

    return {
      user: data?.user || null,
      session: data?.session || null,
      needsEmailConfirmation: Boolean(data?.user && !data?.session),
    };
  }, [loadUserRecords]);

  // [FULLSTACK-WIRE]: Sign out and clear local session state
  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setSession(null);
    setUser(null);
    setProfile(null);
    setPreferences(DEFAULT_PREFERENCES);
  }, []);

  // [FULLSTACK-WIRE]: Update profile in Supabase profiles table and auth user_metadata so Navbar initials update immediately
  const updateProfile = useCallback(
    async (updates) => {
      if (!supabase || !user) {
        throw new Error('You must be signed in to update your profile.');
      }

      const nextProfile = {
        id: user.id,
        full_name: (updates.full_name ?? profile?.full_name ?? '').trim(),
        email: (updates.email ?? profile?.email ?? user.email ?? '').trim(),
        role: (updates.role ?? profile?.role ?? 'Operator').trim(),
        timezone: (updates.timezone ?? profile?.timezone ?? 'Asia/Kolkata (IST)').trim(),
        updated_at: new Date().toISOString(),
      };

      const { error: dbErr } = await supabase
        .from('profiles')
        .upsert(nextProfile, { onConflict: 'id' });
      if (dbErr) throw dbErr;

      const { data: authUpdate, error: authErr } = await supabase.auth.updateUser({
        data: {
          full_name: nextProfile.full_name,
          role: nextProfile.role,
          timezone: nextProfile.timezone,
        },
      });
      if (authErr) throw authErr;

      if (authUpdate?.user) {
        setUser(authUpdate.user);
      }
      setProfile(nextProfile);
      return nextProfile;
    },
    [user, profile]
  );

  // [FULLSTACK-WIRE]: Persist preferences (theme, notifications, voice_enabled, language, save_history) in Supabase
  const updatePreferences = useCallback(
    async (updates) => {
      const nextPrefs = {
        ...preferences,
        ...updates,
      };
      setPreferences(nextPrefs);

      if (!supabase || !user) {
        return nextPrefs;
      }

      const payload = {
        user_id: user.id,
        theme: nextPrefs.theme,
        notifications: Boolean(nextPrefs.notifications),
        voice_enabled: Boolean(nextPrefs.voice_enabled),
        language: nextPrefs.language || 'en',
        save_history: Boolean(nextPrefs.save_history),
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('user_preferences')
        .upsert(payload, { onConflict: 'user_id' });
      if (error) throw error;

      return nextPrefs;
    },
    [user, preferences]
  );

  const toggleTheme = useCallback(async () => {
    const nextTheme = preferences?.theme === 'light' ? 'dark' : 'light';
    return updatePreferences({ theme: nextTheme });
  }, [preferences?.theme, updatePreferences]);

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Agent';

  const initials = computeInitials(displayName, user?.email);

  const value = useMemo(
    () => ({
      isConfigured: isSupabaseConfigured,
      session,
      user,
      isLoggedIn: Boolean(user),
      profile: profile
        ? { ...profile, initials, displayName }
        : user
        ? {
            id: user.id,
            full_name: displayName,
            email: user.email || '',
            role: 'Operator',
            timezone: 'Asia/Kolkata (IST)',
            initials,
            displayName,
          }
        : null,
      preferences,
      loading,
      signIn,
      signUp,
      signOut,
      updateProfile,
      updatePreferences,
      toggleTheme,
    }),
    [
      session,
      user,
      profile,
      initials,
      displayName,
      preferences,
      loading,
      signIn,
      signUp,
      signOut,
      updateProfile,
      updatePreferences,
      toggleTheme,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
