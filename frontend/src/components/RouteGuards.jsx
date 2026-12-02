import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function FullScreenLoader({ label = 'Loading...' }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
      <div className="spinner" />
      <div style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>{label}</div>
    </div>
  );
}

export function ProtectedRoute({ children }) {
  const { loading, isAuthenticated, profile } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader label="Verifying session..." />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (profile && !profile.is_profile_completed && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }
  return children;
}

export function OnboardingRoute({ children }) {
  const { loading, isAuthenticated } = useAuth();
  if (loading) return <FullScreenLoader label="Loading your profile..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export function AdminRoute({ children }) {
  const { loading, isAuthenticated, isAdmin, profile } = useAuth();
  if (loading) return <FullScreenLoader label="Checking permissions..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (profile && !isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}
