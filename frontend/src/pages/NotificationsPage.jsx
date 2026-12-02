import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { normalizeAppLink, timeAgo } from '../utils/format';

export default function NotificationsPage() {
  const { loadUnreadCount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setNotifications(res.notifications || []);
      loadUnreadCount();
    } catch (err) {
      showToast(err.message || 'Unable to load notifications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [loadUnreadCount, showToast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      loadUnreadCount();
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update notifications.', 'error');
    }
  };

  const openNotification = async (n) => {
    if (!n.is_read) {
      await api.patch(`/notifications/${n.id}/read`).catch(() => {});
      loadUnreadCount();
    }
    navigate(normalizeAppLink(n.link_url));
  };

  return (
    <AppLayout
      title="Notifications"
      actions={
        notifications.some((n) => !n.is_read) ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>
            <CheckCheck size={15} /> Mark All Read
          </button>
        ) : null
      }
    >
      <div style={{ maxWidth: 780, margin: '0 auto' }}>
        {loading ? (
          <div className="card">
            <div className="empty-state">
              <div className="spinner" />
            </div>
          </div>
        ) : notifications.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <Bell size={34} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
              <h3>You are all caught up</h3>
              <p>Connection requests, messages, and application updates will appear here.</p>
            </div>
          </div>
        ) : (
          <div className="card">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => openNotification(n)}
                style={{
                  padding: '15px 20px',
                  borderBottom: '1px solid var(--color-border-light)',
                  background: n.is_read ? 'transparent' : 'var(--color-light-orange)',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 14
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{n.title}</div>
                  <div style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                    {n.message}
                  </div>
                </div>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                  {timeAgo(n.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
