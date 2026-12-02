import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Moon, Sun, User } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { profile, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [theme, setTheme] = useState(localStorage.getItem('df_theme') || 'light');

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('df_theme', next);
    document.documentElement.setAttribute('data-theme', next);
    showToast(`Switched to ${next} theme.`, 'info');
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <AppLayout title="Settings">
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="card">
          <div className="card-body">
            <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Account</h3>
            <div style={{ fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 14 }}>
              Signed in as <strong>{profile?.full_name}</strong> ({profile?.email})
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={() => navigate('/profile')}>
                <User size={15} /> Manage Profile
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate('/network')}>
                Manage Blocked Users
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: 17 }}>Appearance</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                Toggle between light and dark display theme.
              </p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={toggleTheme}>
              {theme === 'light' ? (
                <>
                  <Moon size={15} /> Dark Mode
                </>
              ) : (
                <>
                  <Sun size={15} /> Light Mode
                </>
              )}
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: 17 }}>Session</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                Sign out from your account on this browser.
              </p>
            </div>
            <button type="button" className="btn btn-danger" onClick={handleSignOut}>
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
