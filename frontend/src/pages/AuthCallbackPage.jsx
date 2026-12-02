import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSupabaseClient } from '../config/supabase';

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;

    async function handleCallback() {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          throw new Error('Authentication service is unavailable.');
        }

        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const queryParams = new URLSearchParams(window.location.search);
        const oauthError = queryParams.get('error_description') || hashParams.get('error_description');
        if (oauthError) throw new Error(oauthError);

        const code = queryParams.get('code');
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }

        const { data } = await supabase.auth.getSession();
        if (!data?.session) {
          throw new Error('Could not verify your login session. Please sign in again.');
        }

        const profile = await refreshProfile();
        if (!active) return;

        if (profile?.is_profile_completed) {
          navigate('/dashboard', { replace: true });
        } else {
          navigate('/onboarding', { replace: true });
        }
      } catch (err) {
        if (active) setErrorMsg(err.message || 'Sign-in failed.');
      }
    }

    handleCallback();
    return () => {
      active = false;
    };
  }, [navigate, refreshProfile]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="card" style={{ maxWidth: 440, width: '100%' }}>
        <div className="card-body" style={{ textAlign: 'center', padding: 32 }}>
          {errorMsg ? (
            <>
              <h2 style={{ margin: '0 0 10px', fontSize: 20, color: 'var(--color-error)' }}>Sign-In Interrupted</h2>
              <p style={{ margin: '0 0 22px', color: 'var(--color-text-secondary)', fontSize: 14 }}>{errorMsg}</p>
              <Link to="/login" className="btn btn-primary">
                Return to Sign In
              </Link>
            </>
          ) : (
            <>
              <div className="spinner" style={{ marginBottom: 18 }} />
              <h2 style={{ margin: '0 0 8px', fontSize: 19 }}>Completing Sign-In...</h2>
              <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>
                Setting up your Dharashiv Foundation account.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
