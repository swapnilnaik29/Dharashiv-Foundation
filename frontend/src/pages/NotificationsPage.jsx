import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, UserCheck, X } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { normalizeAppLink, timeAgo } from '../utils/format';

export default function NotificationsPage() {
  const { user, loadUnreadCount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [connections, setConnections] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const [notifRes, connRes] = await Promise.all([
        api.get('/notifications'),
        api.get('/connections').catch(() => ({ connections: [] }))
      ]);
      setNotifications(notifRes.notifications || []);
      setConnections(connRes.connections || []);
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

  const findConnectionForNotification = (n) => {
    if (n.type !== 'connection_request' || !n.actor_id) return null;
    return (
      connections.find(
        (c) => c.requester_id === n.actor_id && c.recipient_id === user?.id
      ) || null
    );
  };

  const handleAcceptRequest = async (e, n, conn) => {
    e.stopPropagation();
    setBusyId(n.id);
    try {
      await api.patch(`/connections/${conn.id}`, { status: 'accepted' });
      if (!n.is_read) {
        await api.patch(`/notifications/${n.id}/read`).catch(() => {});
      }
      showToast('Connection accepted! Contact details are now unlocked.', 'success');
      await loadList();
    } catch (err) {
      showToast(err.message || 'Unable to accept connection request.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeclineRequest = async (e, n, conn) => {
    e.stopPropagation();
    setBusyId(n.id);
    try {
      await api.delete(`/connections/${conn.id}`);
      if (!n.is_read) {
        await api.patch(`/notifications/${n.id}/read`).catch(() => {});
      }
      showToast('Connection request declined.', 'info');
      await loadList();
    } catch (err) {
      showToast(err.message || 'Unable to decline connection request.', 'error');
    } finally {
      setBusyId(null);
    }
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
            {notifications.map((n) => {
              const conn = findConnectionForNotification(n);
              const isPendingReq = conn?.status === 'pending';
              const isAcceptedReq = conn?.status === 'accepted';

              return (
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
                    flexWrap: 'wrap',
                    gap: 14
                  }}
                >
                  <div style={{ flex: '1 1 260px' }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5 }}>{n.title}</div>
                    <div style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                      {n.message}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {isPendingReq && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === n.id}
                          className="btn btn-primary btn-sm"
                          onClick={(e) => handleAcceptRequest(e, n, conn)}
                        >
                          <Check size={14} /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyId === n.id}
                          className="btn btn-secondary btn-sm"
                          onClick={(e) => handleDeclineRequest(e, n, conn)}
                        >
                          <X size={14} /> Decline
                        </button>
                      </>
                    )}
                    {isAcceptedReq && (
                      <span className="badge badge-success">
                        <UserCheck size={13} /> Connected
                      </span>
                    )}
                    <span style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                      {timeAgo(n.created_at)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
