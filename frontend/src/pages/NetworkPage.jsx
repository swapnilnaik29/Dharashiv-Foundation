import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ban,
  Briefcase,
  Check,
  Clock,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  X
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ProfileTypeBadge from '../components/ProfileTypeBadge';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_CATEGORIES, PROFILE_TYPES, TALUKAS } from '../config/constants';
import { getAvatarSrc } from '../utils/format';

export default function NetworkPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('feed');
  const [profiles, setProfiles] = useState([]);
  const [connections, setConnections] = useState([]);
  const [blockedList, setBlockedList] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [profileType, setProfileType] = useState('');
  const [taluka, setTaluka] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => {
        if (res.categories?.length) setCategories(res.categories.map((c) => c.name));
      })
      .catch(() => {});
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ excludeSelf: 'true', limit: '120' });
      if (appliedQuery.trim()) params.set('q', appliedQuery.trim());
      if (profileType) params.set('profileType', profileType);
      if (taluka) params.set('taluka', taluka);
      if (category) params.set('category', category);

      const [profRes, connRes, blockRes] = await Promise.all([
        api.get(`/profiles?${params.toString()}`),
        api.get('/connections'),
        api.get('/connections/blocked').catch(() => ({ blocked: [] }))
      ]);

      setProfiles(profRes.profiles || []);
      setConnections(connRes.connections || []);
      setBlockedList(blockRes.blocked || []);
    } catch (err) {
      showToast(err.message || 'Unable to load network directory.', 'error');
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, profileType, taluka, category, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setAppliedQuery(searchInput);
  };

  const resetFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setProfileType('');
    setTaluka('');
    setCategory('');
  };

  const handleConnect = async (targetUserId) => {
    try {
      await api.post('/connections', { recipientId: targetUserId });
      showToast('Connection request sent!', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to send connection request.', 'error');
    }
  };

  const handleAccept = async (connId) => {
    try {
      await api.patch(`/connections/${connId}`, { status: 'accepted' });
      showToast('Connection accepted! Contact details are now unlocked.', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Unable to accept request.', 'error');
    }
  };

  const handleRemoveConnection = async (connId, msg = 'Connection removed.') => {
    try {
      await api.delete(`/connections/${connId}`);
      showToast(msg, 'info');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Unable to update connection.', 'error');
    }
  };

  const handleBlock = async (targetUserId, targetName) => {
    if (!window.confirm(`Block ${targetName || 'this user'}? They will no longer appear in your network or message you.`)) {
      return;
    }
    try {
      await api.post('/connections/block', { targetUserId });
      showToast(`${targetName || 'Member'} has been blocked.`, 'info');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Unable to block user.', 'error');
    }
  };

  const handleUnblock = async (targetUserId, targetName) => {
    try {
      await api.delete(`/connections/block/${targetUserId}`);
      showToast(`${targetName || 'Member'} unblocked.`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Unable to unblock user.', 'error');
    }
  };

  const acceptedConns = connections.filter((c) => c.status === 'accepted');
  const incomingPending = connections.filter((c) => c.status === 'pending' && c.recipient_id === user?.id);
  const outgoingPending = connections.filter((c) => c.status === 'pending' && c.requester_id === user?.id);

  const activeFiltersCount = [profileType, taluka, category, appliedQuery].filter(Boolean).length;

  const renderMemberFeedCard = (member) => {
    const details = member.profile_details || {};
    const rel = member.relationship_status || 'none';
    const conn = member.connection;

    let headline = member.profession || '';
    if (member.profile_type === 'student' && details.institution) {
      headline = `${details.course || 'Student'} at ${details.institution}`;
    } else if (member.profile_type === 'business_owner' && member.company_name) {
      headline = `${member.company_name}${member.business_category ? ` • ${member.business_category}` : ''}`;
    } else if (member.company_name) {
      headline = `${member.profession || 'Professional'} at ${member.company_name}`;
    }

    const summary =
      member.business_description ||
      member.services_offered ||
      details.skills ||
      details.skills_learning ||
      details.bio ||
      details.community_interests ||
      '';

    return (
      <article key={member.id} className="card card-interactive">
        <div className="card-body">
          {/* Card Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
              <Link to={`/profile/${member.id}`}>
                <img
                  src={getAvatarSrc(member.avatar_url)}
                  alt={member.full_name}
                  className="avatar"
                  style={{ width: 58, height: 58 }}
                />
              </Link>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Link
                    to={`/profile/${member.id}`}
                    style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text-primary)' }}
                  >
                    {member.full_name}
                  </Link>
                  {member.username && (
                    <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>@{member.username}</span>
                  )}
                  <ProfileTypeBadge profileType={member.profile_type} />
                </div>
                {headline && (
                  <div style={{ fontSize: 14, color: 'var(--color-text-secondary)', marginTop: 3 }}>{headline}</div>
                )}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                    marginTop: 6,
                    fontSize: 12.5,
                    color: 'var(--color-text-muted)'
                  }}
                >
                  {(member.native_village || member.taluka) && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={13} />
                      {[member.native_village, member.taluka ? `${member.taluka} Taluka` : '']
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  )}
                  {member.current_city && <span>Lives in {member.current_city}</span>}
                </div>
              </div>
            </div>

            <Link to={`/profile/${member.id}`} className="btn btn-ghost btn-sm">
              View Profile
            </Link>
          </div>

          {/* Card Body / Summary */}
          {summary && (
            <p style={{ margin: '14px 0 12px', fontSize: 14, color: 'var(--color-text-primary)', lineHeight: 1.6 }}>
              {summary}
            </p>
          )}

          {/* Extra type metadata chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: summary ? 0 : 12 }}>
            {member.profile_type === 'student' && details.graduation_year && (
              <span className="badge badge-orange">
                <GraduationCap size={13} /> Class of {details.graduation_year}
              </span>
            )}
            {member.profile_type === 'business_owner' && member.business_type && (
              <span className="badge badge-success">
                <Briefcase size={13} /> {member.business_type}
              </span>
            )}
            {(member.networking_interests || []).slice(0, 3).map((tag) => (
              <span
                key={tag}
                style={{
                  fontSize: 12,
                  padding: '3px 10px',
                  borderRadius: 99,
                  background: 'var(--color-surface-hover)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text-secondary)'
                }}
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Contact Visibility Strip */}
          <div
            style={{
              marginTop: 14,
              padding: '10px 14px',
              borderRadius: 10,
              background: member.is_contact_visible ? 'var(--color-success-bg)' : 'var(--color-surface-hover)',
              border: `1px solid ${member.is_contact_visible ? 'var(--color-success-border)' : 'var(--color-border-light)'}`,
              fontSize: 13,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 14
            }}
          >
            {member.is_contact_visible ? (
              <>
                {member.phone_number && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                    <Phone size={14} /> {member.phone_number}
                  </span>
                )}
                {member.email && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                    <Mail size={14} /> {member.email}
                  </span>
                )}
              </>
            ) : (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)' }}>
                <Lock size={14} /> Connect with {member.full_name?.split(' ')[0]} to unlock phone number and email
              </span>
            )}
          </div>

          {/* Action Bar */}
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--color-border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {rel === 'accepted' ? (
                <>
                  <span className="badge badge-success">
                    <UserCheck size={13} /> Connected
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`/messages?with=${member.id}`)}
                  >
                    <MessageSquare size={14} /> Message
                  </button>
                </>
              ) : rel === 'pending_received' && conn ? (
                <>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAccept(conn.id)}>
                    <Check size={14} /> Accept Request
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleRemoveConnection(conn.id, 'Request declined.')}
                  >
                    Decline
                  </button>
                </>
              ) : rel === 'pending_sent' && conn ? (
                <>
                  <span className="badge badge-warning">
                    <Clock size={13} /> Request Sent
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleRemoveConnection(conn.id, 'Connection request cancelled.')}
                  >
                    Cancel Request
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => handleConnect(member.id)}>
                  <UserPlus size={14} /> Connect
                </button>
              )}

              {rel !== 'accepted' && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate(`/messages?with=${member.id}`)}
                >
                  <MessageSquare size={14} /> Message
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--color-error)' }}
              onClick={() => handleBlock(member.id, member.full_name)}
            >
              <Ban size={14} /> Block
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <AppLayout title="Network">
      <div className="network-feed-column">
        {/* Tabs */}
        <div className="tabs-bar" style={{ marginBottom: 4 }}>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'feed' ? 'active' : ''}`}
            onClick={() => setActiveTab('feed')}
          >
            All Members ({profiles.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'connected' ? 'active' : ''}`}
            onClick={() => setActiveTab('connected')}
          >
            Connected ({acceptedConns.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'requests' ? 'active' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            Requests ({incomingPending.length + outgoingPending.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'blocked' ? 'active' : ''}`}
            onClick={() => setActiveTab('blocked')}
          >
            Blocked ({blockedList.length})
          </button>
        </div>

        {/* Quick Pending Requests Banner on Network Tab */}
        {activeTab === 'feed' && incomingPending.length > 0 && (
          <div className="card" style={{ borderColor: 'var(--color-primary-orange)', background: 'var(--color-light-orange)' }}>
            <div className="card-body" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 15, color: 'var(--color-primary-brown)' }}>
                  Pending Connection Requests ({incomingPending.length})
                </strong>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveTab('requests')}>
                  View All Requests
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {incomingPending.slice(0, 3).map((c) => {
                  const other = c.requester;
                  return (
                    <div
                      key={c.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--color-surface)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img
                          src={getAvatarSrc(other?.avatar_url)}
                          alt={other?.full_name}
                          className="avatar"
                          style={{ width: 38, height: 38 }}
                        />
                        <div>
                          <Link to={`/profile/${other?.id}`} style={{ fontWeight: 700, fontSize: 14 }}>
                            {other?.full_name}
                          </Link>
                          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                            {[other?.profession, other?.taluka].filter(Boolean).join(' • ')}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAccept(c.id)}>
                          <Check size={14} /> Accept
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRemoveConnection(c.id, 'Request declined.')}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Search + Filter Controls for Social Member Feed */}
        {activeTab === 'feed' && (
          <div className="card">
            <div className="card-body" style={{ padding: 16 }}>
              <form
                onSubmit={handleSearchSubmit}
                style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}
              >
                <div style={{ position: 'relative', flex: '1 1 240px' }}>
                  <Search
                    size={16}
                    style={{
                      position: 'absolute',
                      left: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--color-text-muted)'
                    }}
                  />
                  <input
                    type="text"
                    className="form-control"
                    style={{ paddingLeft: 36 }}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search by name, village, skill, company, or taluka..."
                  />
                </div>

                <button type="submit" className="btn btn-primary">
                  <Search size={15} /> Search
                </button>

                <button
                  type="button"
                  className={`btn ${showFilters ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setShowFilters((v) => !v)}
                >
                  <SlidersHorizontal size={15} />
                  <span>Filter{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}</span>
                </button>

                {activeFiltersCount > 0 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
                    <X size={14} /> Clear
                  </button>
                )}
              </form>

              {showFilters && (
                <div
                  className="grid-3"
                  style={{
                    marginTop: 14,
                    paddingTop: 14,
                    borderTop: '1px solid var(--color-border-light)'
                  }}
                >
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Profile Type</label>
                    <select
                      className="form-control"
                      value={profileType}
                      onChange={(e) => setProfileType(e.target.value)}
                    >
                      <option value="">All 4 Profile Types</option>
                      {PROFILE_TYPES.map((pt) => (
                        <option key={pt.value} value={pt.value}>
                          {pt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Taluka / Place</label>
                    <input
                      type="text"
                      list="network-taluka-suggestions"
                      className="form-control"
                      placeholder="Any taluka or place..."
                      value={taluka}
                      onChange={(e) => setTaluka(e.target.value)}
                    />
                    <datalist id="network-taluka-suggestions">
                      {TALUKAS.map((t) => (
                        <option key={t} value={t} />
                      ))}
                    </datalist>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Industry / Category</label>
                    <select className="form-control" value={category} onChange={(e) => setCategory(e.target.value)}>
                      <option value="">All Categories</option>
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="card">
            <div className="empty-state">
              <div className="spinner" />
              <p style={{ marginTop: 14 }}>Loading community profiles...</p>
            </div>
          </div>
        ) : activeTab === 'feed' ? (
          profiles.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <h3>No matching profiles found</h3>
                <p>Try adjusting your search keywords or filters.</p>
                {activeFiltersCount > 0 && (
                  <button type="button" className="btn btn-secondary" onClick={resetFilters}>
                    Reset All Filters
                  </button>
                )}
              </div>
            </div>
          ) : (
            profiles.map(renderMemberFeedCard)
          )
        ) : activeTab === 'connected' ? (
          acceptedConns.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <h3>No connections yet</h3>
                <p>Explore the All Members feed to connect with fellow students, professionals, and business owners.</p>
              </div>
            </div>
          ) : (
            acceptedConns.map((c) => {
              const other = c.requester_id === user?.id ? c.recipient : c.requester;
              if (!other) return null;
              return (
                <div key={c.id} className="card">
                  <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <Link to={`/profile/${other.id}`}>
                        <img src={getAvatarSrc(other.avatar_url)} alt={other.full_name} className="avatar" style={{ width: 52, height: 52 }} />
                      </Link>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <Link to={`/profile/${other.id}`} style={{ fontWeight: 700, fontSize: 16 }}>
                            {other.full_name}
                          </Link>
                          <ProfileTypeBadge profileType={other.profile_type} />
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                          {[other.profession, other.company_name, other.taluka].filter(Boolean).join(' • ')}
                        </div>
                        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4, fontSize: 12.5 }}>
                          {other.phone_number && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Phone size={12} /> {other.phone_number}
                            </span>
                          )}
                          {other.email && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Mail size={12} /> {other.email}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/messages?with=${other.id}`)}>
                        <MessageSquare size={14} /> Message
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleRemoveConnection(c.id)}>
                        Disconnect
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleBlock(other.id, other.full_name)}>
                        Block
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )
        ) : activeTab === 'requests' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <div className="card-body">
                <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Incoming Requests ({incomingPending.length})</h3>
                {incomingPending.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>No pending incoming requests.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {incomingPending.map((c) => {
                      const other = c.requester;
                      return (
                        <div
                          key={c.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 12,
                            padding: 12,
                            borderRadius: 10,
                            background: 'var(--color-surface-hover)'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <img src={getAvatarSrc(other?.avatar_url)} alt={other?.full_name} className="avatar" style={{ width: 44, height: 44 }} />
                            <div>
                              <Link to={`/profile/${other?.id}`} style={{ fontWeight: 700 }}>
                                {other?.full_name}
                              </Link>
                              <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                                {[other?.profession, other?.taluka].filter(Boolean).join(' • ')}
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAccept(c.id)}>
                              Accept
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleRemoveConnection(c.id, 'Request declined.')}
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Sent Requests ({outgoingPending.length})</h3>
                {outgoingPending.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>No pending sent requests.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {outgoingPending.map((c) => {
                      const other = c.recipient;
                      return (
                        <div
                          key={c.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 12,
                            padding: 12,
                            borderRadius: 10,
                            background: 'var(--color-surface-hover)'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <img src={getAvatarSrc(other?.avatar_url)} alt={other?.full_name} className="avatar" style={{ width: 44, height: 44 }} />
                            <div>
                              <Link to={`/profile/${other?.id}`} style={{ fontWeight: 700 }}>
                                {other?.full_name}
                              </Link>
                              <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                                {[other?.profession, other?.taluka].filter(Boolean).join(' • ')}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleRemoveConnection(c.id, 'Request cancelled.')}
                          >
                            Cancel Request
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-body">
              <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Blocked Users ({blockedList.length})</h3>
              {blockedList.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>
                  You have not blocked any members.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {blockedList.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 12,
                        padding: 12,
                        borderRadius: 10,
                        background: 'var(--color-surface-hover)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <img
                          src={getAvatarSrc(item.user?.avatar_url)}
                          alt={item.user?.full_name}
                          className="avatar"
                          style={{ width: 44, height: 44 }}
                        />
                        <div>
                          <div style={{ fontWeight: 700 }}>{item.user?.full_name}</div>
                          <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                            {[item.user?.profession, item.user?.taluka].filter(Boolean).join(' • ')}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleUnblock(item.user.id, item.user.full_name)}
                      >
                        Unblock User
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
