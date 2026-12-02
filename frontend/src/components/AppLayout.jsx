import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Calendar,
  FileText,
  Home,
  LayoutGrid,
  Megaphone,
  Menu,
  MessageSquare,
  Rss,
  Settings,
  ShieldCheck,
  User,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MEDIA_ASSETS } from '../config/mediaAssets';
import { getAvatarSrc } from '../utils/format';
import ProfileTypeBadge from './ProfileTypeBadge';

const MEMBER_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/feed', label: 'Community Feed', icon: Rss },
  { to: '/network', label: 'Network', icon: Users },
  { to: '/messages', label: 'Messages', icon: MessageSquare },
  { to: '/jobs', label: 'Jobs & Careers', icon: Briefcase },
  { to: '/applications', label: 'Applications', icon: FileText },
  { to: '/events', label: 'Events', icon: Calendar },
  { to: '/announcements', label: 'Announcements', icon: Megaphone }
];

const ADMIN_LINKS = [
  { to: '/admin', label: 'Admin Overview', icon: ShieldCheck, end: true },
  { to: '/admin/members', label: 'Members Directory', icon: Users },
  { to: '/admin/moderation', label: 'Moderation Queue', icon: LayoutGrid },
  { to: '/admin/jobs', label: 'Manage Jobs', icon: Briefcase },
  { to: '/admin/events', label: 'Manage Events', icon: Calendar },
  { to: '/admin/announcements', label: 'Manage Notices', icon: Megaphone },
  { to: '/admin/categories', label: 'Categories', icon: FileText },
  { to: '/admin/settings', label: 'Portal Settings', icon: Settings }
];

export default function AppLayout({ title, actions, children }) {
  const { profile, isAdmin, unreadNotifications } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={closeSidebar}
      />

      <aside className={`app-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Link to="/dashboard" onClick={closeSidebar} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src={MEDIA_ASSETS.logos.full}
              alt="Dharashiv Foundation"
              style={{ height: 34, width: 'auto', maxWidth: 185, objectFit: 'contain' }}
            />
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-sm mobile-menu-btn"
            onClick={closeSidebar}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main Navigation">
          <div className="nav-section-label">Community</div>
          {MEMBER_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={closeSidebar}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="nav-section-label">Account</div>
          <NavLink
            to="/profile"
            onClick={closeSidebar}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <User size={18} />
            <span>My Profile</span>
          </NavLink>
          <NavLink
            to="/notifications"
            onClick={closeSidebar}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Bell size={18} />
            <span>Notifications</span>
            {unreadNotifications > 0 && <span className="nav-badge">{unreadNotifications}</span>}
          </NavLink>
          <NavLink
            to="/settings"
            onClick={closeSidebar}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>

          {isAdmin && (
            <>
              <div className="nav-section-label">Administration</div>
              {ADMIN_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={Boolean(item.end)}
                    onClick={closeSidebar}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <Link
            to="/profile"
            onClick={closeSidebar}
            style={{ display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <img
              src={getAvatarSrc(profile?.avatar_url)}
              alt={profile?.full_name || 'Member'}
              className="avatar"
              style={{ width: 40, height: 40 }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {profile?.full_name || 'Member'}
              </div>
              <div style={{ marginTop: 2 }}>
                <ProfileTypeBadge profileType={profile?.profile_type} size="sm" />
              </div>
            </div>
          </Link>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div className="header-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <h1 className="header-title">{title}</h1>
          </div>

          <div className="header-actions">
            {actions}
            <Link to="/notifications" className="icon-btn" aria-label="Notifications">
              <Bell size={18} />
              {unreadNotifications > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -3,
                    right: -3,
                    background: 'var(--color-primary-orange)',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 700,
                    minWidth: 17,
                    height: 17,
                    borderRadius: 99,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px'
                  }}
                >
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
