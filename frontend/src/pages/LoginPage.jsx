import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MEDIA_ASSETS } from '../config/mediaAssets';

export default function LoginPage() {
  const { isAuthenticated, profile, loading, signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const [signingIn, setSigningIn] = useState(false);

  if (!loading && isAuthenticated) {
    return <Navigate to={profile?.is_profile_completed ? '/dashboard' : '/onboarding'} replace />;
  }

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      showToast(err.message || 'Unable to start Google sign-in.', 'error');
      setSigningIn(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        background: 'var(--color-warm-bg)'
      }}
    >
      <div
        style={{
          background: 'linear-gradient(145deg, #4A1905 0%, #9E3007 60%, #FF7A18 100%)',
          color: '#FFFFFF',
          padding: '48px 36px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 32
        }}
      >
        <div>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              color: 'rgba(255,255,255,0.9)',
              fontSize: 14,
              fontWeight: 600
            }}
          >
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </div>

        <div style={{ maxWidth: 420 }}>
          <img
            src={MEDIA_ASSETS.logos.emblem}
            alt="Dharashiv Foundation"
            style={{ width: 76, height: 76, marginBottom: 20 }}
          />
          <h1 style={{ margin: '0 0 14px', fontSize: 32, fontWeight: 800, lineHeight: 1.2 }}>
            Welcome to the Dharashiv Foundation Network
          </h1>
          <p style={{ margin: 0, fontSize: 15.5, color: 'rgba(255,255,255,0.9)', lineHeight: 1.65 }}>
            Sign in securely with your Google account to create your regional profile, connect with members across
            Dharashiv district, explore opportunities, and participate in community discussions.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: 'rgba(255,255,255,0.85)' }}>
          <ShieldCheck size={18} />
          <span>Phone &amp; email are shared only with your mutual connections.</span>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 24px'
        }}
      >
        <div className="card" style={{ width: '100%', maxWidth: 420 }}>
          <div className="card-body" style={{ padding: 32 }}>
            <div style={{ marginBottom: 24, textAlign: 'center' }}>
              <img
                src={MEDIA_ASSETS.logos.full}
                alt="Dharashiv Foundation"
                style={{ height: 42, margin: '0 auto 14px' }}
              />
              <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 700 }}>Sign In to Continue</h2>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)' }}>
                New and returning members use the same secure Google sign-in.
              </p>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="btn btn-secondary btn-lg"
              style={{ width: '100%', padding: '13px 18px', fontWeight: 600 }}
            >
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#FFC107"
                  d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"
                />
                <path
                  fill="#FF3D00"
                  d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
                />
                <path
                  fill="#4CAF50"
                  d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
                />
                <path
                  fill="#1976D2"
                  d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C41 35.5 44 30.2 44 24c0-1.3-.1-2.7-.4-3.9z"
                />
              </svg>
              <span>{signingIn ? 'Redirecting to Google...' : 'Continue with Google'}</span>
            </button>

            <p style={{ marginTop: 22, marginBottom: 0, textAlign: 'center', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
              By continuing, you agree to uphold community standards and mutual respect across the Dharashiv Foundation portal.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
