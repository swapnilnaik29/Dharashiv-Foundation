import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Briefcase, Calendar, Shield, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MEDIA_ASSETS } from '../config/mediaAssets';
import { PROFILE_TYPES } from '../config/constants';

export default function LandingPage() {
  const { isAuthenticated, profile, loading } = useAuth();

  if (!loading && isAuthenticated) {
    return <Navigate to={profile?.is_profile_completed ? '/dashboard' : '/onboarding'} replace />;
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--color-warm-bg)' }}>
      {/* Navbar */}
      <header
        style={{
          background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid var(--color-border)',
          position: 'sticky',
          top: 0,
          zIndex: 100
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16
          }}
        >
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src={MEDIA_ASSETS.logos.full} alt="Dharashiv Foundation" style={{ height: 36, width: 'auto' }} />
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to="/login" className="btn btn-primary">
              Sign In / Join Network <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section
        style={{
          background: 'linear-gradient(135deg, #4A1905 0%, #8A2C08 55%, #FF7A18 100%)',
          color: '#FFFFFF',
          padding: '72px 24px'
        }}
      >
        <div
          style={{
            maxWidth: 1140,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 40,
            alignItems: 'center'
          }}
        >
          <div>
            <span
              style={{
                display: 'inline-block',
                padding: '5px 14px',
                borderRadius: 99,
                background: 'rgba(255,255,255,0.16)',
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 16
              }}
            >
              Uniting All 8 Talukas of Dharashiv
            </span>
            <h1 style={{ margin: '0 0 18px', fontSize: 'clamp(2rem, 4vw, 3rem)', lineHeight: 1.16, fontWeight: 800 }}>
              Connect. Collaborate. Grow with Dharashiv.
            </h1>
            <p style={{ margin: '0 0 28px', fontSize: 17, color: 'rgba(255,255,255,0.9)', lineHeight: 1.65 }}>
              The trusted regional portal bringing together students, working professionals, business owners, and
              community members from Dharashiv, Tuljapur, Omerga, Kalamb, Paranda, Bhum, Lohara, and Washi.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link
                to="/login"
                className="btn btn-lg"
                style={{ background: '#FFFFFF', color: '#702507', fontWeight: 700 }}
              >
                Join with Google <ArrowRight size={18} />
              </Link>
            </div>
          </div>

          <div
            style={{
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: 20,
              padding: 28,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 16
            }}
          >
            <img src={MEDIA_ASSETS.logos.emblem} alt="Dharashiv Emblem" style={{ width: 92, height: 92 }} />
            <div style={{ fontWeight: 700, fontSize: 19 }}>Privacy-First Regional Directory</div>
            <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.88)', maxWidth: 360 }}>
              Your phone number and email remain private until two members mutually accept a connection request.
            </div>
          </div>
        </div>
      </section>

      {/* 4 Profile Categories */}
      <section style={{ maxWidth: 1140, margin: '0 auto', padding: '64px 24px 32px', width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 800 }}>Built for Every Member of Our Community</h2>
          <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
            Dedicated profile tracks tailored to your role in the Dharashiv ecosystem.
          </p>
        </div>

        <div className="grid-4">
          {PROFILE_TYPES.map((pt) => (
            <div key={pt.value} className="card card-interactive">
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <img src={pt.symbol} alt={pt.label} style={{ width: 52, height: 52 }} />
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{pt.label}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>{pt.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Core Features */}
      <section style={{ maxWidth: 1140, margin: '0 auto', padding: '24px 24px 72px', width: '100%' }}>
        <div className="grid-4">
          <div className="card">
            <div className="card-body">
              <Users size={24} color="#A83208" />
              <h4 style={{ margin: '12px 0 6px', fontSize: 16 }}>Interactive Network</h4>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                Browse member profiles, search by village or skill, and send connection requests in one tap.
              </p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <Shield size={24} color="#059669" />
              <h4 style={{ margin: '12px 0 6px', fontSize: 16 }}>Protected Contacts</h4>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                Email and phone details unlock only after mutual connection, with instant block controls.
              </p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <Briefcase size={24} color="#1D4ED8" />
              <h4 style={{ margin: '12px 0 6px', fontSize: 16 }}>Regional Careers</h4>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                Discover jobs, internships, and local hiring opportunities with direct resume applications.
              </p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <Calendar size={24} color="#7C3AED" />
              <h4 style={{ margin: '12px 0 6px', fontSize: 16 }}>Community Events</h4>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                RSVP to business summits, career guidance camps, and official regional announcements.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer
        style={{
          marginTop: 'auto',
          borderTop: '1px solid var(--color-border)',
          background: 'var(--color-surface)',
          padding: '22px 24px',
          textAlign: 'center',
          fontSize: 13.5,
          color: 'var(--color-text-secondary)'
        }}
      >
        Dharashiv Foundation &copy; {new Date().getFullYear()} — Regional Community &amp; Business Portal
      </footer>
    </div>
  );
}
