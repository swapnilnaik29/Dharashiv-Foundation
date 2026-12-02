/**
 * Dharashiv Foundation - Authentication Module
 * Supports Google OAuth via Supabase Auth (production) and Local SQLite Testing Auth (dev).
 */

import { getSupabase } from './supabase-client.js';
import { apiRequest, LOCAL_TOKEN_KEY } from './api-client.js';
import { mockStore } from './mock-store.js';

export async function getAuthMode() {
  try {
    return await apiRequest('/auth/mode', { skipAuth: true });
  } catch {
    return { dbMode: 'supabase', storageMode: 'supabase', localAuthEnabled: false };
  }
}

export async function signInLocal({ email, full_name, role = 'member' }) {
  const res = await apiRequest('/auth/local-login', {
    method: 'POST',
    body: { email, full_name, role },
    skipAuth: true
  });
  localStorage.setItem(LOCAL_TOKEN_KEY, res.token);
  return res.profile;
}

export async function signInWithGoogle() {
  const supabase = await getSupabase();

  if (supabase.isMock) {
    let demoUser = mockStore.getCurrentUser();
    if (!demoUser) {
      demoUser = {
        id: 'user-' + Date.now(),
        email: 'user@dharashiv.org',
        full_name: '',
        role: 'member',
        is_active: true,
        is_profile_completed: false
      };
      mockStore.setCurrentUser(demoUser);
    }
    window.location.href = demoUser.is_profile_completed ? '/dashboard.html' : '/register.html';
    return;
  }

  const redirectUrl = `${window.location.origin}/auth-callback.html`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectUrl,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent'
      }
    }
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function signOut() {
  localStorage.removeItem(LOCAL_TOKEN_KEY);
  const supabase = await getSupabase();
  try {
    await supabase.auth.signOut();
  } catch (err) {
    console.warn('Sign out warning:', err);
  }
  mockStore.setCurrentUser(null);
  window.location.href = '/login.html';
}

export async function getSession() {
  const localToken = localStorage.getItem(LOCAL_TOKEN_KEY);
  if (localToken) {
    try {
      const res = await apiRequest('/profiles/me');
      if (res?.profile) {
        return { access_token: localToken, user: { id: res.profile.id, email: res.profile.email } };
      }
    } catch {
      localStorage.removeItem(LOCAL_TOKEN_KEY);
    }
  }

  const supabase = await getSupabase();
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) return null;
  return session;
}

export async function getCurrentProfile() {
  const localToken = localStorage.getItem(LOCAL_TOKEN_KEY);
  if (localToken) {
    try {
      const res = await apiRequest('/profiles/me');
      return res.profile || null;
    } catch {
      localStorage.removeItem(LOCAL_TOKEN_KEY);
      return null;
    }
  }

  const supabase = await getSupabase();

  if (supabase.isMock) {
    return mockStore.getCurrentUser();
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;

  try {
    const res = await apiRequest('/profiles/me');
    return res.profile || null;
  } catch (err) {
    console.warn('Backend /profiles/me fallback to direct Supabase:', err.message);
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle();
    return profile || null;
  }
}

export async function handleAuthCallback() {
  const supabase = await getSupabase();

  if (supabase.isMock) {
    const user = mockStore.getCurrentUser();
    window.location.href = user?.is_profile_completed ? '/dashboard.html' : '/register.html';
    return;
  }

  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) {
    throw new Error(error?.message || 'Failed to authenticate session with Google.');
  }

  const profile = await getCurrentProfile();

  if (!profile || !profile.is_profile_completed) {
    window.location.href = '/register.html';
  } else {
    window.location.href = '/dashboard.html';
  }
}
