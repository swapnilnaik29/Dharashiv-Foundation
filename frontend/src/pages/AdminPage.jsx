import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Image as ImageIcon, Plus, Trash2, X } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ImageEditorModal from '../components/ImageEditorModal';
import ProfileTypeBadge from '../components/ProfileTypeBadge';
import { api } from '../config/api';
import { getSupabaseClient } from '../config/supabase';
import { useToast } from '../context/ToastContext';
import { DEFAULT_CATEGORIES, TALUKAS } from '../config/constants';
import { formatDateTime } from '../utils/format';

export default function AdminPage({ section = 'overview' }) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({});
  const [members, setMembers] = useState([]);
  const [reports, setReports] = useState([]);
  const [moderationPosts, setModerationPosts] = useState([]);
  const [pendingAnnouncements, setPendingAnnouncements] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventRegs, setEventRegs] = useState({});
  const [openEventId, setOpenEventId] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState([]);

  const [memberSearch, setMemberSearch] = useState('');
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    event_date: '',
    venue: '',
    taluka: TALUKAS[0],
    category: DEFAULT_CATEGORIES[0],
    capacity: 100,
    costType: 'free',
    costAmount: ''
  });
  const [eventBannerFile, setEventBannerFile] = useState(null);
  const [annMediaFile, setAnnMediaFile] = useState(null);
  const [rawAdminImage, setRawAdminImage] = useState(null);
  const [annForm, setAnnForm] = useState({ title: '', content: '', priority: 'normal' });
  const [guidelinesText, setGuidelinesText] = useState('');
  const [newSettingKey, setNewSettingKey] = useState('');
  const [newSettingDesc, setNewSettingDesc] = useState('');
  const [newSettingVal, setNewSettingVal] = useState('');

  const loadSection = useCallback(async () => {
    setLoading(true);
    try {
      if (section === 'overview') {
        const [statsRes, postsRes, jobsRes] = await Promise.all([
          api.get('/admin/stats'),
          api.get('/posts?limit=6').catch(() => ({ posts: [] })),
          api.get('/jobs?limit=6').catch(() => ({ jobs: [] }))
        ]);
        setStats(statsRes);
        setModerationPosts(postsRes.posts || []);
        setJobs(jobsRes.jobs || []);
      } else if (section === 'members') {
        const res = await api.get(`/admin/members?q=${encodeURIComponent(memberSearch)}`);
        setMembers(res.members || []);
      } else if (section === 'moderation') {
        const [repRes, postRes, annRes] = await Promise.all([
          api.get('/admin/reports?status=pending'),
          api.get('/posts?limit=100'),
          api.get('/announcements?includeAll=true&limit=100')
        ]);
        setReports(repRes.reports || []);
        setModerationPosts(postRes.posts || []);
        setPendingAnnouncements(
          (annRes.announcements || []).filter((a) => a.status === 'pending' || !a.is_official)
        );
      } else if (section === 'jobs') {
        const res = await api.get('/jobs?limit=100');
        setJobs(res.jobs || []);
      } else if (section === 'events') {
        const res = await api.get('/events?limit=100');
        setEvents(res.events || []);
      } else if (section === 'announcements') {
        const res = await api.get('/announcements?includeAll=true&limit=100');
        setAnnouncements(res.announcements || []);
      } else if (section === 'categories') {
        const res = await api.get('/admin/categories');
        setCategories(res.categories || []);
      } else if (section === 'settings') {
        const res = await api.get('/admin/settings');
        const list = res.settings || [];
        setSettings(list);
        const cg = list.find((s) => s.key === 'community_guidelines');
        if (cg) {
          const val = typeof cg.value === 'string' ? cg.value : JSON.stringify(cg.value, null, 2);
          setGuidelinesText(val);
        }
      }
    } catch (err) {
      showToast(err.message || 'Unable to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [section, memberSearch, showToast]);

  useEffect(() => {
    loadSection();
  }, [loadSection]);

  const toggleMemberStatus = async (m) => {
    try {
      await api.patch(`/admin/members/${m.id}/status`, { is_active: !m.is_active });
      showToast(`Updated status for ${m.full_name}.`, 'success');
      loadSection();
    } catch (err) {
      showToast(err.message || 'Failed to update member status.', 'error');
    }
  };

  const handleReportAction = async (id, action) => {
    try {
      await api.post(`/admin/reports/${id}/${action}`);
      showToast(`Report ${action}d.`, 'success');
      loadSection();
    } catch (err) {
      showToast(err.message || 'Action failed.', 'error');
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (eventForm.costType === 'paid' && (!eventForm.costAmount || Number(eventForm.costAmount) <= 0)) {
      showToast('Please enter a valid event fee in Rs.', 'error');
      return;
    }
    const formattedCost =
      eventForm.costType === 'paid' ? `Rs ${Number(eventForm.costAmount)}` : 'Free';
    try {
      let bannerUrl = null;
      if (eventBannerFile) {
        const fd = new FormData();
        fd.append('uploadType', 'post_media');
        fd.append('file', eventBannerFile);
        const up = await api.upload('/storage/upload', fd);
        bannerUrl = up.fileUrl || up.url;
      }

      await api.post('/events', {
        title: eventForm.title,
        description: eventForm.description,
        event_date: eventForm.event_date,
        venue: eventForm.venue,
        taluka: eventForm.taluka,
        category: eventForm.category,
        capacity: Number(eventForm.capacity) || 100,
        event_cost: formattedCost,
        banner_url: bannerUrl
      });
      setEventForm({
        title: '',
        description: '',
        event_date: '',
        venue: '',
        taluka: TALUKAS[0],
        category: DEFAULT_CATEGORIES[0],
        capacity: 100,
        costType: 'free',
        costAmount: ''
      });
      setEventBannerFile(null);
      showToast('Event created!', 'success');
      loadSection();
    } catch (err) {
      showToast(err.message || 'Could not create event.', 'error');
    }
  };

  const handleCreateAnn = async (e) => {
    e.preventDefault();
    try {
      let mediaUrl = null;
      if (annMediaFile) {
        const fd = new FormData();
        fd.append('uploadType', 'announcement_attachment');
        fd.append('file', annMediaFile);
        const up = await api.upload('/storage/upload', fd);
        mediaUrl = up.fileUrl || up.url;
      }
      await api.post('/announcements', { ...annForm, media_url: mediaUrl });
      setAnnForm({ title: '', content: '', priority: 'normal' });
      setAnnMediaFile(null);
      showToast('Announcement published!', 'success');
      loadSection();
    } catch (err) {
      showToast(err.message || 'Could not publish announcement.', 'error');
    }
  };

  const handleSaveSetting = async (e) => {
    e.preventDefault();
    try {
      let parsed = guidelinesText;
      try {
        parsed = JSON.parse(guidelinesText);
      } catch {
        // store string or wrapped object
      }
      await api.put('/admin/settings', {
        key: 'community_guidelines',
        value: parsed,
        description: 'Community standards for posting and networking.'
      });
      showToast('Portal guidelines saved!', 'success');
      loadSection();
    } catch (err) {
      showToast(err.message || 'Could not save settings.', 'error');
    }
  };

  const titles = {
    overview: 'Admin Overview',
    members: 'Manage Members',
    moderation: 'Moderation Queue',
    jobs: 'Manage Jobs',
    events: 'Manage Events',
    announcements: 'Manage Notices',
    categories: 'Industry Categories',
    settings: 'Portal Settings'
  };

  return (
    <AppLayout title={titles[section] || 'Admin Portal'}>
      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
          </div>
        </div>
      ) : (
        <>
          {section === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="grid-4">
                <Link to="/admin/members" className="card card-interactive">
                  <div className="card-body">
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Total Members</div>
                    <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>{stats.membersCount ?? 0}</div>
                  </div>
                </Link>
                <Link to="/admin/moderation" className="card card-interactive">
                  <div className="card-body">
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Community Posts</div>
                    <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>{stats.postsCount ?? moderationPosts.length ?? 0}</div>
                  </div>
                </Link>
                <Link to="/admin/jobs" className="card card-interactive">
                  <div className="card-body">
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Active Jobs</div>
                    <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>{stats.activeJobsCount ?? stats.jobsCount ?? jobs.length ?? 0}</div>
                  </div>
                </Link>
                <Link to="/admin/moderation" className="card card-interactive">
                  <div className="card-body">
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Pending Reports</div>
                    <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6, color: 'var(--color-error)' }}>
                      {stats.pendingReportsCount ?? 0}
                    </div>
                  </div>
                </Link>
              </div>

              <div className="grid-2">
                <div className="card">
                  <div className="card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <h3 style={{ margin: 0, fontSize: 16.5 }}>Recent Community Posts</h3>
                      <Link to="/admin/moderation" style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-primary-rust)' }}>
                        Moderate All
                      </Link>
                    </div>
                    {moderationPosts.length === 0 ? (
                      <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-muted)' }}>No community posts yet.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {moderationPosts.map((p) => (
                          <div key={p.id} style={{ paddingBottom: 10, borderBottom: '1px solid var(--color-border-light)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                              <strong style={{ fontSize: 13.5 }}>{p.author?.full_name || 'Member'}</strong>
                              <span className="badge badge-orange">{p.category}</span>
                            </div>
                            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 3 }}>
                              {p.content?.slice(0, 120)}
                              {p.content?.length > 120 ? '...' : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="card">
                  <div className="card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <h3 style={{ margin: 0, fontSize: 16.5 }}>Active Job Listings</h3>
                      <Link to="/admin/jobs" style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-primary-rust)' }}>
                        Manage Jobs
                      </Link>
                    </div>
                    {jobs.length === 0 ? (
                      <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-muted)' }}>No active jobs yet.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {jobs.map((j) => (
                          <div key={j.id} style={{ paddingBottom: 10, borderBottom: '1px solid var(--color-border-light)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                              <strong style={{ fontSize: 13.5 }}>{j.title}</strong>
                              <span className="badge badge-info">{j.job_type}</span>
                            </div>
                            <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                              {j.company_name} • {j.location}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {section === 'members' && (
            <div className="card">
              <div className="card-body">
                <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                  <input
                    type="text"
                    className="form-control"
                    style={{ maxWidth: 340 }}
                    placeholder="Filter members by name or email..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                  />
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Type</th>
                        <th>Taluka</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td>
                            <Link to={`/profile/${m.id}`} style={{ fontWeight: 700 }}>
                              {m.full_name}
                            </Link>
                            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{m.email}</div>
                          </td>
                          <td>
                            <ProfileTypeBadge profileType={m.profile_type} />
                          </td>
                          <td>{m.taluka || '—'}</td>
                          <td style={{ textTransform: 'capitalize' }}>{m.role}</td>
                          <td>
                            <span className={`badge ${m.is_active ? 'badge-success' : 'badge-error'}`}>
                              {m.is_active ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-sm ${m.is_active ? 'btn-danger' : 'btn-secondary'}`}
                              onClick={() => toggleMemberStatus(m)}
                            >
                              {m.is_active ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'moderation' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div>
                <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Reported Items ({reports.length})</h3>
                {reports.length === 0 ? (
                  <div className="card">
                    <div className="empty-state">
                      <h3>No pending reports</h3>
                      <p>Reported posts, comments, or profiles will appear here.</p>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {reports.map((r) => (
                      <div key={r.id} className="card">
                        <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
                          <div style={{ flex: '1 1 320px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span className="badge badge-warning">{r.target_type}</span>
                              <span style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                                Reported by {r.reporter?.full_name || 'Member'}
                              </span>
                            </div>
                            <h4 style={{ margin: '8px 0 4px' }}>{r.reason}</h4>
                            {r.details && (
                              <p style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                                {r.details}
                              </p>
                            )}
                            {r.target && (
                              <div
                                style={{
                                  padding: 10,
                                  borderRadius: 10,
                                  background: 'var(--color-surface-hover)',
                                  border: '1px solid var(--color-border-light)',
                                  fontSize: 13
                                }}
                              >
                                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                                  {r.target.author?.full_name || r.target.title || 'Reported Content'}
                                </div>
                                <div>{r.target.content || r.target.description || ''}</div>
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleReportAction(r.id, 'resolve')}>
                              <Check size={14} /> Remove &amp; Resolve
                            </button>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleReportAction(r.id, 'dismiss')}>
                              <X size={14} /> Dismiss
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>
                  Pending Member Announcements ({pendingAnnouncements.length})
                </h3>
                {pendingAnnouncements.length === 0 ? (
                  <div className="card">
                    <div className="empty-state">
                      <h3>No pending announcements</h3>
                      <p>Announcements submitted by community members will appear here for approval.</p>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {pendingAnnouncements.map((a) => (
                      <div key={a.id} className="card">
                        <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
                          <div style={{ flex: '1 1 320px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                              <strong>{a.title}</strong>
                              <span className="badge badge-warning">{a.priority || 'normal'}</span>
                              {a.author?.full_name && (
                                <span style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                                  Submitted by {a.author.full_name}
                                </span>
                              )}
                            </div>
                            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>{a.content}</p>
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={async () => {
                                await api.patch(`/announcements/${a.id}/approve`);
                                showToast('Announcement approved and published!', 'success');
                                loadSection();
                              }}
                            >
                              <Check size={14} /> Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={async () => {
                                await api.delete(`/announcements/${a.id}`);
                                showToast('Announcement removed.', 'info');
                                loadSection();
                              }}
                            >
                              <Trash2 size={14} /> Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Community Posts Moderation ({moderationPosts.length})</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {moderationPosts.map((p) => (
                    <div key={p.id} className="card">
                      <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
                        <div style={{ flex: '1 1 320px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <strong>{p.author?.full_name || 'Member'}</strong>
                            <span className="badge badge-orange">{p.category}</span>
                          </div>
                          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>{p.content}</p>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            await api.delete(`/posts/${p.id}`);
                            showToast('Post removed.', 'info');
                            loadSection();
                          }}
                        >
                          <Trash2 size={14} /> Delete Post
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'jobs' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {jobs.map((j) => (
                <div key={j.id} className="card">
                  <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{j.title}</div>
                      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                        {j.company_name} • {j.location}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={async () => {
                        await api.delete(`/jobs/${j.id}`);
                        showToast('Job deleted.', 'info');
                        loadSection();
                      }}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {section === 'events' && (
            <div className="grid-2">
              <form onSubmit={handleCreateEvent} className="card">
                <div className="card-body">
                  <h3 style={{ margin: '0 0 14px', fontSize: 17 }}>Create Event</h3>
                  <div className="form-group">
                    <label className="form-label">Event Title *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      value={eventForm.title}
                      onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Date &amp; Time *</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      required
                      value={eventForm.event_date}
                      onChange={(e) => setEventForm({ ...eventForm, event_date: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Venue *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      value={eventForm.venue}
                      onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Taluka / Place *</label>
                    <input
                      type="text"
                      list="admin-taluka-suggestions"
                      required
                      className="form-control"
                      value={eventForm.taluka}
                      onChange={(e) => setEventForm({ ...eventForm, taluka: e.target.value })}
                      placeholder="Enter any taluka or place name"
                    />
                    <datalist id="admin-taluka-suggestions">
                      {TALUKAS.map((t) => (
                        <option key={t} value={t} />
                      ))}
                    </datalist>
                  </div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Maximum Registration Count *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        className="form-control"
                        value={eventForm.capacity}
                        onChange={(e) => setEventForm({ ...eventForm, capacity: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Event Cost *</label>
                      <select
                        className="form-control"
                        value={eventForm.costType}
                        onChange={(e) => setEventForm({ ...eventForm, costType: e.target.value })}
                      >
                        <option value="free">Free</option>
                        <option value="paid">Paid (in Rs)</option>
                      </select>
                    </div>
                  </div>
                  {eventForm.costType === 'paid' && (
                    <div className="form-group">
                      <label className="form-label">Ticket Price (in Rs) *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        className="form-control"
                        placeholder="e.g., 250"
                        value={eventForm.costAmount}
                        onChange={(e) => setEventForm({ ...eventForm, costAmount: e.target.value })}
                      />
                    </div>
                  )}
                  <div className="form-group">
                    <label className="form-label">Description *</label>
                    <textarea
                      className="form-control"
                      required
                      value={eventForm.description}
                      onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Event Banner / Photo (Optional)</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                        <ImageIcon size={15} />
                        <span>{eventBannerFile ? eventBannerFile.name : 'Attach & Edit Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setRawAdminImage({ file: f, target: 'event' });
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {eventBannerFile && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEventBannerFile(null)}>
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary">
                    <Plus size={15} /> Create Event
                  </button>
                </div>
              </form>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {events.map((ev) => {
                  const isOpen = openEventId === ev.id;
                  const regs = eventRegs[ev.id] || [];
                  return (
                    <div key={ev.id} className="card">
                      <div className="card-body">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 700 }}>{ev.title}</span>
                              <span className={`badge ${ev.event_cost && ev.event_cost !== 'Free' ? 'badge-info' : 'badge-success'}`}>
                                {ev.event_cost || 'Free'}
                              </span>
                              <span className="badge badge-orange">
                                {ev.attendees_count ?? 0} / {ev.capacity || 100} registered
                              </span>
                            </div>
                            <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                              {formatDateTime(ev.event_date)} • {ev.venue}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={async () => {
                                if (isOpen) {
                                  setOpenEventId(null);
                                  return;
                                }
                                setOpenEventId(ev.id);
                                try {
                                  const res = await api.get(`/events/${ev.id}/registrations`);
                                  setEventRegs((prev) => ({ ...prev, [ev.id]: res.registrations || [] }));
                                } catch (err) {
                                  showToast(err.message || 'Unable to load registrations.', 'error');
                                }
                              }}
                            >
                              {isOpen ? 'Hide Registrations' : `Registrations (${ev.attendees_count ?? 0})`}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={async () => {
                                await api.delete(`/events/${ev.id}`);
                                showToast('Event deleted.', 'info');
                                loadSection();
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--color-border-light)' }}>
                            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                              Registered Members ({regs.length})
                            </div>
                            {regs.length === 0 ? (
                              <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>No registrations yet.</div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {regs.map((r) => (
                                  <div
                                    key={r.id}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      gap: 8,
                                      padding: '7px 10px',
                                      borderRadius: 8,
                                      background: 'var(--color-surface-hover)',
                                      fontSize: 13
                                    }}
                                  >
                                    <div>
                                      <strong>{r.user?.full_name || 'Member'}</strong>
                                      {r.user?.taluka ? ` • ${r.user.taluka}` : ''}
                                      {r.user?.phone_number ? ` • ${r.user.phone_number}` : ''}
                                      {r.user?.email ? ` (${r.user.email})` : ''}
                                    </div>
                                    <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                                      {formatDateTime(r.registered_at)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'announcements' && (
            <div className="grid-2">
              <form onSubmit={handleCreateAnn} className="card">
                <div className="card-body">
                  <h3 style={{ margin: '0 0 14px', fontSize: 17 }}>Publish Announcement</h3>
                  <div className="form-group">
                    <label className="form-label">Title *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      value={annForm.title}
                      onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Priority</label>
                    <select
                      className="form-control"
                      value={annForm.priority}
                      onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value })}
                    >
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Content *</label>
                    <textarea
                      className="form-control"
                      required
                      value={annForm.content}
                      onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Attachment (Image or PDF)</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                        <ImageIcon size={15} />
                        <span>{annMediaFile ? annMediaFile.name : 'Choose Image or PDF'}</span>
                        <input
                          type="file"
                          accept="image/*,.pdf,application/pdf"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            if (f.type.startsWith('image/')) {
                              setRawAdminImage({ file: f, target: 'ann' });
                            } else {
                              setAnnMediaFile(f);
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {annMediaFile && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAnnMediaFile(null)}>
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Publish Notice
                  </button>
                </div>
              </form>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {announcements.map((a) => (
                  <div key={a.id} className="card">
                    <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{a.title}</div>
                        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>{a.content}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {!a.is_official && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              await api.patch(`/announcements/${a.id}/approve`);
                              showToast('Approved!', 'success');
                              loadSection();
                            }}
                          >
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            await api.delete(`/announcements/${a.id}`);
                            showToast('Deleted.', 'info');
                            loadSection();
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'categories' && (
            <div className="grid-2">
              {categories.map((cat) => (
                <div key={cat.id || cat.slug} className="card">
                  <div className="card-body">
                    <div style={{ fontWeight: 700, fontSize: 15.5 }}>{cat.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                      {cat.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {section === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 820 }}>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanKey = newSettingKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                  if (!cleanKey) {
                    showToast('Setting key is required.', 'error');
                    return;
                  }
                  let parsedVal = newSettingVal.trim();
                  try {
                    parsedVal = JSON.parse(parsedVal);
                  } catch {
                    parsedVal = { value: parsedVal };
                  }
                  try {
                    await api.put('/admin/settings', {
                      key: cleanKey,
                      value: parsedVal,
                      description: newSettingDesc.trim()
                    });
                    setNewSettingKey('');
                    setNewSettingDesc('');
                    setNewSettingVal('');
                    showToast(`Setting "${cleanKey}" saved!`, 'success');
                    loadSection();
                  } catch (err) {
                    showToast(err.message || 'Could not add setting.', 'error');
                  }
                }}
                className="card"
              >
                <div className="card-body">
                  <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Add or Update Portal Setting</h3>
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Setting Key *</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        placeholder="e.g., support_email or announcement_banner"
                        value={newSettingKey}
                        onChange={(e) => setNewSettingKey(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Short description of this setting"
                        value={newSettingDesc}
                        onChange={(e) => setNewSettingDesc(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Value (JSON or plain text) *</label>
                    <textarea
                      className="form-control"
                      rows={3}
                      required
                      placeholder='e.g., {"enabled": true} or plain text'
                      value={newSettingVal}
                      onChange={(e) => setNewSettingVal(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">
                    <Plus size={15} /> Save Setting
                  </button>
                </div>
              </form>

              <div className="card">
                <div className="card-body">
                  <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>
                    Configured Settings ({settings.length})
                  </h3>
                  {settings.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-muted)' }}>No settings found.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {settings.map((s) => (
                        <div
                          key={s.key}
                          style={{
                            padding: 14,
                            borderRadius: 10,
                            border: '1px solid var(--color-border-light)',
                            background: 'var(--color-surface-hover)'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <div>
                              <strong style={{ fontSize: 14.5 }}>{s.key}</strong>
                              {s.description && (
                                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>{s.description}</div>
                              )}
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  setNewSettingKey(s.key);
                                  setNewSettingDesc(s.description || '');
                                  setNewSettingVal(
                                    typeof s.value === 'string' ? s.value : JSON.stringify(s.value, null, 2)
                                  );
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={async () => {
                                  if (!window.confirm(`Delete setting "${s.key}"?`)) return;
                                  try {
                                    const supabase = getSupabaseClient();
                                    if (!supabase) throw new Error('Supabase client unavailable.');
                                    const { error } = await supabase
                                      .from('platform_settings')
                                      .delete()
                                      .eq('key', s.key);
                                    if (error) throw error;
                                    setSettings((prev) => prev.filter((item) => item.key !== s.key));
                                    showToast(`Deleted setting "${s.key}".`, 'info');
                                  } catch (err) {
                                    showToast(err.message || 'Could not delete setting.', 'error');
                                  }
                                }}
                              >
                                <Trash2 size={14} /> Delete
                              </button>
                            </div>
                          </div>
                          <pre
                            style={{
                              margin: '8px 0 0',
                              padding: 8,
                              borderRadius: 6,
                              background: 'var(--color-surface)',
                              fontSize: 12,
                              overflowX: 'auto'
                            }}
                          >
                            {typeof s.value === 'string' ? s.value : JSON.stringify(s.value, null, 2)}
                          </pre>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <form onSubmit={handleSaveSetting} className="card">
                <div className="card-body">
                  <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Community Guidelines Quick Editor</h3>
                  <div className="form-group">
                    <label className="form-label">Policy Payload</label>
                    <textarea
                      className="form-control"
                      rows={5}
                      value={guidelinesText}
                      onChange={(e) => setGuidelinesText(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Save Community Guidelines
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}
      <ImageEditorModal
        file={rawAdminImage?.file || null}
        mode="post"
        onCancel={() => setRawAdminImage(null)}
        onConfirm={(editedFile) => {
          if (rawAdminImage?.target === 'event') setEventBannerFile(editedFile);
          else if (rawAdminImage?.target === 'ann') setAnnMediaFile(editedFile);
          setRawAdminImage(null);
        }}
      />
    </AppLayout>
  );
}
