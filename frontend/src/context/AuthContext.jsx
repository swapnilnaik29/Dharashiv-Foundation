import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../config/api';
import { hasSupabaseConfig } from '../config/env';
import { getSupabaseClient } from '../config/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const loadUnreadCount = useCallback(async () => {
    try {
      const data = await api.get('/notifications');
      const unread = (data.notifications || []).filter((n) => !n.is_read).length;
      setUnreadNotifications(unread);
    } catch {
      // silent
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await api.get('/profiles/me');
      setProfile(data.profile || null);
      loadUnreadCount();
      return data.profile || null;
    } catch {
      setProfile(null);
      return null;
    }
  }, [loadUnreadCount]);

  useEffect(() => {
    let mounted = true;
    const supabase = getSupabaseClient();

    const savedTheme = localStorage.getItem('df_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);

    if (!supabase || !hasSupabaseConfig()) {
      setLoading(false);
      return;
    }

    async function init() {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const currentSession = data?.session || null;
        setSession(currentSession);
        if (currentSession) {
          await refreshProfile();
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    init();

    const { data: authSub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession || null);
      if (nextSession) {
        await refreshProfile();
      } else {
        setProfile(null);
        setUnreadNotifications(0);
      }
    });

    return () => {
      mounted = false;
      authSub?.subscription?.unsubscribe();
    };
  }, [refreshProfile]);

  const signInWithGoogle = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Authentication service is not configured.');
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth-callback`
      }
    });
    if (error) throw error;
  };

  const signOut = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setUnreadNotifications(0);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        profile,
        loading,
        isAuthenticated: Boolean(session?.user),
        isAdmin: profile?.role === 'admin',
        unreadNotifications,
        setProfile,
        refreshProfile,
        loadUnreadCount,
        signInWithGoogle,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
