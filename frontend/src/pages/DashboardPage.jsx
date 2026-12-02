import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, Calendar, Megaphone, MessageSquare, Rss, Users } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ProfileTypeBadge from '../components/ProfileTypeBadge';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { formatDate, getAvatarSrc, timeAgo } from '../utils/format';

export default function DashboardPage() {
  const { profile, user } = useAuth();
  const [data, setData] = useState({
    posts: [],
    jobs: [],
    events: [],
    announcements: [],
    connectionsCount: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/posts?limit=4').catch(() => ({ posts: [] })),
      api.get('/jobs?limit=4').catch(() => ({ jobs: [] })),
      api.get('/events').catch(() => ({ events: [] })),
      api.get('/announcements').catch(() => ({ announcements: [] })),
      api.get('/connections').catch(() => ({ connections: [] }))
    ])
      .then(([p, j, e, a, c]) => {
        if (!active) return;
        const accepted = (c.connections || []).filter((conn) => conn.status === 'accepted').length;
        setData({
          posts: p.posts || [],
          jobs: j.jobs || [],
          events: e.events || [],
          announcements: a.announcements || [],
          connectionsCount: accepted
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <AppLayout title="Dashboard">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Welcome Hero */}
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, #4A1905 0%, #9E3007 60%, #FF7A18 100%)',
            color: '#fff',
            border: 'none'
          }}
        >
          <div
            className="card-body"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 18, padding: 26 }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                <span style={{ fontSize: 13, opacity: 0.9 }}>Welcome back,</span>
                <ProfileTypeBadge profileType={profile?.profile_type} />
              </div>
              <h2 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>
                {profile?.full_name || 'Community Member'}
              </h2>
              <p style={{ margin: 0, opacity: 0.9, fontSize: 14.5 }}>
                {[profile?.native_village, profile?.taluka ? `${profile.taluka} Taluka` : '', profile?.current_city]
                  .filter(Boolean)
                  .join(' • ') || 'Dharashiv Foundation Member Portal'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/network" className="btn" style={{ background: '#fff', color: '#702507' }}>
                <Users size={16} /> Explore Network
              </Link>
              <Link to="/feed" className="btn" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}>
                <Rss size={16} /> Community Feed
              </Link>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid-4">
          <Link to="/network" className="card card-interactive">
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 600 }}>Connections</span>
                <Users size={18} color="#A83208" />
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{data.connectionsCount}</div>
            </div>
          </Link>
          <Link to="/jobs" className="card card-interactive">
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 600 }}>Open Jobs</span>
                <Briefcase size={18} color="#1D4ED8" />
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{data.jobs.length}</div>
            </div>
          </Link>
          <Link to="/events" className="card card-interactive">
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 600 }}>Upcoming Events</span>
                <Calendar size={18} color="#047857" />
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{data.events.length}</div>
            </div>
          </Link>
          <Link to="/messages" className="card card-interactive">
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 600 }}>Direct Messages</span>
                <MessageSquare size={18} color="#7C3AED" />
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 14, color: 'var(--color-primary-rust)' }}>
                Open Inbox <ArrowRight size={14} style={{ verticalAlign: 'middle' }} />
              </div>
            </div>
          </Link>
        </div>

        {loading ? (
          <div className="card">
            <div className="empty-state">
              <div className="spinner" />
            </div>
          </div>
        ) : (
          <div className="grid-2">
            {/* Latest Posts */}
            <div className="card">
              <div className="card-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <h3 style={{ margin: 0, fontSize: 17 }}>Recent Community Updates</h3>
                  <Link to="/feed" style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-primary-rust)' }}>
                    View Feed
                  </Link>
                </div>
                {data.posts.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>No posts yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {data.posts.map((post) => (
                      <div
                        key={post.id}
                        style={{ paddingBottom: 12, borderBottom: '1px solid var(--color-border-light)' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                          <img
                            src={getAvatarSrc(post.author?.avatar_url)}
                            alt={post.author?.full_name}
                            className="avatar"
                            style={{ width: 32, height: 32 }}
                          />
                          <div>
                            <div style={{ fontSize: 13.5, fontWeight: 700 }}>{post.author?.full_name}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{timeAgo(post.created_at)}</div>
                          </div>
                        </div>
                        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                          {post.content.slice(0, 140)}
                          {post.content.length > 140 ? '...' : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Upcoming Events & Announcements */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="card">
                <div className="card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 17 }}>Official Announcements</h3>
                    <Link to="/announcements" style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-primary-rust)' }}>
                      See All
                    </Link>
                  </div>
                  {data.announcements.length === 0 ? (
                    <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>No announcements right now.</p>
                  ) : (
                    data.announcements.slice(0, 3).map((a) => (
                      <div key={a.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--color-border-light)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14 }}>
                          <Megaphone size={14} color="#A83208" /> {a.title}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                          {formatDate(a.created_at)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="card">
                <div className="card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 17 }}>Upcoming Events</h3>
                    <Link to="/events" style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-primary-rust)' }}>
                      View Calendar
                    </Link>
                  </div>
                  {data.events.length === 0 ? (
                    <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>No upcoming events scheduled.</p>
                  ) : (
                    data.events.slice(0, 3).map((ev) => (
                      <div key={ev.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--color-border-light)' }}>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{ev.title}</div>
                        <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                          {formatDate(ev.event_date)} • {ev.location}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
