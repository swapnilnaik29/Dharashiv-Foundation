import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Ban,
  Building2,
  Camera,
  Check,
  Clock,
  Edit3,
  Globe,
  Linkedin,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldOff,
  UserCheck,
  UserMinus,
  UserPlus
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ImageEditorModal from '../components/ImageEditorModal';
import Modal from '../components/Modal';
import ProfileTypeBadge from '../components/ProfileTypeBadge';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_CATEGORIES, NETWORKING_INTEREST_OPTIONS, PROFILE_TYPES, TALUKAS } from '../config/constants';
import { getAvatarSrc } from '../utils/format';

export default function ProfilePage() {
  const { id } = useParams();
  const { user, profile: myProfile, setProfile: setMyProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const isOwnProfile = !id || id === user?.id;
  const [targetProfile, setTargetProfile] = useState(null);
  const [connection, setConnection] = useState(null);
  const [isBlockedByMe, setIsBlockedByMe] = useState(false);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState('');
  const [pendingCrop, setPendingCrop] = useState(null);
  const [editForm, setEditForm] = useState(null);

  const handleUploadProfileImage = async (file, uploadType) => {
    if (!file) return;
    setUploadingMedia(uploadType);
    try {
      const sendUpload = async (typeName) => {
        const fd = new FormData();
        fd.append('uploadType', typeName);
        fd.append('file', file);
        return api.upload('/storage/upload', fd);
      };

      let up;
      try {
        up = await sendUpload(uploadType);
      } catch (err) {
        if (uploadType === 'banner' && String(err.message || '').includes('Invalid uploadType')) {
          up = await sendUpload('avatar');
        } else {
          throw err;
        }
      }

      const url = up.fileUrl || up.url;
      const field = uploadType === 'banner' ? 'banner_url' : 'avatar_url';
      const res = await api.put('/profiles/me', { [field]: url });
      setTargetProfile(res.profile);
      setMyProfile(res.profile);
      setEditForm((prev) => (prev ? { ...prev, [field]: url } : prev));
      setPendingCrop(null);
      showToast(uploadType === 'banner' ? 'Banner updated!' : 'Profile photo updated!', 'success');
    } catch (err) {
      showToast(err.message || 'Unable to upload image.', 'error');
    } finally {
      setUploadingMedia('');
    }
  };

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => {
        if (res.categories?.length) setCategories(res.categories.map((c) => c.name));
      })
      .catch(() => {});
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      if (isOwnProfile) {
        const res = await api.get('/profiles/me');
        setTargetProfile(res.profile);
        setMyProfile(res.profile);
        setConnection(null);
        setIsBlockedByMe(false);
      } else {
        const res = await api.get(`/profiles/${id}`);
        setTargetProfile(res.profile);
        setConnection(res.connection || null);
        setIsBlockedByMe(Boolean(res.isBlockedByMe));
      }
    } catch (err) {
      setTargetProfile(null);
      showToast(err.message || 'Profile is unavailable.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, isOwnProfile, setMyProfile, showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const openEditModal = () => {
    const p = targetProfile || myProfile;
    const d = p?.profile_details || {};
    setEditForm({
      full_name: p?.full_name || '',
      username: p?.username || '',
      phone_number: p?.phone_number || '',
      native_village: p?.native_village || '',
      taluka: p?.taluka || '',
      district: p?.district || 'Dharashiv',
      current_city: p?.current_city || '',
      profile_type: ['student', 'professional', 'business_owner', 'general'].includes(p?.profile_type)
        ? p.profile_type
        : 'general',
      profession: p?.profession || '',
      company_name: p?.company_name || '',
      business_category: p?.business_category || '',
      business_type: p?.business_type || '',
      services_offered: p?.services_offered || '',
      business_description: p?.business_description || '',
      website_url: p?.website_url || '',
      linkedin_url: p?.linkedin_url || '',
      networking_interests: Array.isArray(p?.networking_interests) ? p.networking_interests : [],
      details: {
        institution: d.institution || '',
        course: d.course || '',
        graduation_year: d.graduation_year || '',
        skills_learning: d.skills_learning || '',
        experience_years: d.experience_years || '',
        skills: d.skills || '',
        business_stage: d.business_stage || '',
        team_size: d.team_size || '',
        community_interests: d.community_interests || '',
        bio: d.bio || ''
      }
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editForm.full_name.trim() || editForm.phone_number.replace(/\D/g, '').length < 10) {
      showToast('Full name and a valid phone number are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put('/profiles/me', {
        full_name: editForm.full_name.trim(),
        username: editForm.username.trim(),
        phone_number: editForm.phone_number.trim(),
        native_village: editForm.native_village.trim(),
        taluka: editForm.taluka,
        district: editForm.district.trim() || 'Dharashiv',
        current_city: editForm.current_city.trim(),
        profile_type: editForm.profile_type,
        profession: editForm.profession.trim() || null,
        company_name: editForm.company_name.trim() || null,
        business_category: editForm.business_category || null,
        business_type: editForm.business_type || null,
        services_offered: editForm.services_offered.trim() || null,
        business_description: editForm.business_description.trim() || null,
        website_url: editForm.website_url.trim() || null,
        linkedin_url: editForm.linkedin_url.trim() || null,
        networking_interests: editForm.networking_interests,
        profile_details: editForm.details,
        is_profile_completed: true
      });
      setTargetProfile(res.profile);
      setMyProfile(res.profile);
      setEditOpen(false);
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Unable to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConnect = async () => {
    try {
      await api.post('/connections', { recipientId: targetProfile.id });
      showToast('Connection request sent!', 'success');
      loadProfile();
    } catch (err) {
      showToast(err.message || 'Could not send request.', 'error');
    }
  };

  const handleAccept = async () => {
    try {
      await api.patch(`/connections/${connection.id}`, { status: 'accepted' });
      showToast('Connection accepted! Phone and email are now visible.', 'success');
      loadProfile();
    } catch (err) {
      showToast(err.message || 'Could not accept request.', 'error');
    }
  };

  const handleRemoveConnection = async () => {
    if (!connection) return;
    try {
      await api.delete(`/connections/${connection.id}`);
      showToast('Connection updated.', 'info');
      loadProfile();
    } catch (err) {
      showToast(err.message || 'Unable to update connection.', 'error');
    }
  };

  const handleBlock = async () => {
    if (!window.confirm(`Block ${targetProfile.full_name}? They will no longer be able to contact or see you.`)) {
      return;
    }
    try {
      await api.post('/connections/block', { targetUserId: targetProfile.id });
      showToast(`${targetProfile.full_name} has been blocked.`, 'info');
      loadProfile();
    } catch (err) {
      showToast(err.message || 'Unable to block user.', 'error');
    }
  };

  const handleUnblock = async () => {
    try {
      await api.delete(`/connections/block/${targetProfile.id}`);
      showToast(`${targetProfile.full_name} has been unblocked.`, 'success');
      loadProfile();
    } catch (err) {
      showToast(err.message || 'Unable to unblock user.', 'error');
    }
  };

  const details = targetProfile?.profile_details || {};

  return (
    <AppLayout
      title={isOwnProfile ? 'My Profile' : targetProfile?.full_name || 'Member Profile'}
      actions={
        isOwnProfile && targetProfile ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={openEditModal}>
            <Edit3 size={15} /> Edit Profile
          </button>
        ) : null
      }
    >
      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
          </div>
        </div>
      ) : !targetProfile ? (
        <div className="card">
          <div className="empty-state">
            <h3>Profile not found</h3>
            <p>This profile may be inactive or unavailable.</p>
          </div>
        </div>
      ) : (
        <div style={{ maxWidth: 900, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Hero Header Card */}
          <div className="card">
            <div
              style={{
                height: 150,
                background: targetProfile.banner_url
                  ? `url(${targetProfile.banner_url}) center/cover no-repeat`
                  : 'linear-gradient(135deg, #4A1905 0%, #A83208 60%, #FF7A18 100%)',
                borderRadius: '14px 14px 0 0',
                position: 'relative'
              }}
            >
              {isOwnProfile && (
                <label
                  className="btn btn-secondary btn-sm"
                  style={{
                    position: 'absolute',
                    top: 12,
                    right: 12,
                    cursor: 'pointer',
                    background: 'rgba(255,255,255,0.9)',
                    color: '#1D1D1F'
                  }}
                >
                  <Camera size={14} />
                  <span>{uploadingMedia === 'banner' ? 'Uploading...' : 'Change Banner'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    disabled={Boolean(uploadingMedia)}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setPendingCrop({ file: f, mode: 'banner' });
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
            <div className="card-body" style={{ paddingTop: 14 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: 16
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', marginTop: -54 }}>
                    <img
                      src={getAvatarSrc(targetProfile.avatar_url)}
                      alt={targetProfile.full_name}
                      className="avatar"
                      style={{
                        width: 96,
                        height: 96,
                        border: '4px solid var(--color-surface)',
                        background: 'var(--color-surface)'
                      }}
                    />
                    {isOwnProfile && (
                      <label
                        title="Change profile picture"
                        style={{
                          position: 'absolute',
                          bottom: 2,
                          right: 2,
                          width: 30,
                          height: 30,
                          borderRadius: '50%',
                          background: 'var(--color-primary-orange)',
                          color: '#fff',
                          border: '2px solid var(--color-surface)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer'
                        }}
                      >
                        <Camera size={14} />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          style={{ display: 'none' }}
                          disabled={Boolean(uploadingMedia)}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setPendingCrop({ file: f, mode: 'avatar' });
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}
                  </div>
                  <div style={{ paddingTop: 2 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <h2 style={{ margin: 0, fontSize: 23, fontWeight: 800, color: 'var(--color-text-primary)' }}>
                        {targetProfile.full_name}
                      </h2>
                      {targetProfile.username && (
                        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-muted)' }}>
                          @{targetProfile.username}
                        </span>
                      )}
                      <ProfileTypeBadge profileType={targetProfile.profile_type} size="md" />
                    </div>
                    {targetProfile.profession && (
                      <div style={{ fontSize: 15, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                        {targetProfile.profession}
                        {targetProfile.company_name ? ` • ${targetProfile.company_name}` : ''}
                      </div>
                    )}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 14,
                        flexWrap: 'wrap',
                        marginTop: 6,
                        fontSize: 13,
                        color: 'var(--color-text-muted)'
                      }}
                    >
                      {(targetProfile.native_village || targetProfile.taluka) && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={14} />
                          {[targetProfile.native_village, targetProfile.taluka ? `${targetProfile.taluka} Taluka` : '', targetProfile.district]
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      )}
                      {targetProfile.current_city && <span>Current City: {targetProfile.current_city}</span>}
                    </div>
                  </div>
                </div>

                {/* Action Buttons on Another User's Profile */}
                {!isOwnProfile && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {isBlockedByMe ? (
                      <button type="button" className="btn btn-secondary" onClick={handleUnblock}>
                        <ShieldOff size={16} /> Unblock Member
                      </button>
                    ) : (
                      <>
                        {connection?.status === 'accepted' ? (
                          <>
                            <span className="badge badge-success" style={{ padding: '7px 12px', fontSize: 13 }}>
                              <UserCheck size={14} /> Connected
                            </span>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={handleRemoveConnection}
                            >
                              <UserMinus size={14} /> Disconnect
                            </button>
                          </>
                        ) : connection?.status === 'pending' && connection.recipient_id === user?.id ? (
                          <>
                            <button type="button" className="btn btn-primary" onClick={handleAccept}>
                              <Check size={16} /> Accept Connection
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={handleRemoveConnection}>
                              Decline
                            </button>
                          </>
                        ) : connection?.status === 'pending' ? (
                          <button type="button" className="btn btn-secondary" onClick={handleRemoveConnection}>
                            <Clock size={15} /> Requested (Cancel)
                          </button>
                        ) : (
                          <button type="button" className="btn btn-primary" onClick={handleConnect}>
                            <UserPlus size={16} /> Connect
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => navigate(`/messages?with=${targetProfile.id}`)}
                        >
                          <MessageSquare size={16} /> Message
                        </button>

                        <button type="button" className="btn btn-danger btn-sm" onClick={handleBlock}>
                          <Ban size={15} /> Block
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid-2">
            {/* Contact Information (Strict Privacy Enforcement) */}
            <div className="card">
              <div className="card-body">
                <h3 style={{ margin: '0 0 14px', fontSize: 16.5, fontWeight: 700 }}>Contact Details</h3>
                {(isOwnProfile || targetProfile.is_contact_visible || connection?.status === 'accepted') ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                      <Phone size={16} color="#A83208" />
                      <span>{targetProfile.phone_number || 'Not provided'}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                      <Mail size={16} color="#A83208" />
                      <span>{targetProfile.email || 'Not provided'}</span>
                    </div>
                    {targetProfile.linkedin_url && (
                      <a
                        href={targetProfile.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--color-info)' }}
                      >
                        <Linkedin size={16} /> LinkedIn Profile
                      </a>
                    )}
                    {targetProfile.website_url && (
                      <a
                        href={targetProfile.website_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--color-info)' }}
                      >
                        <Globe size={16} /> Website / Portfolio
                      </a>
                    )}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 12,
                      background: 'var(--color-light-orange)',
                      color: 'var(--color-primary-brown)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      fontSize: 13.5
                    }}
                  >
                    <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>Contact Details Protected</div>
                      <div>
                        Phone number and email address become visible automatically after both members accept a connection.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Category-Specific Background Details */}
            <div className="card">
              <div className="card-body">
                <h3 style={{ margin: '0 0 14px', fontSize: 16.5, fontWeight: 700 }}>Profile Background</h3>

                {targetProfile.profile_type === 'student' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                    <div>
                      <strong>Institution:</strong> {details.institution || '—'}
                    </div>
                    <div>
                      <strong>Course / Stream:</strong> {details.course || '—'}
                    </div>
                    <div>
                      <strong>Graduation Year:</strong> {details.graduation_year || '—'}
                    </div>
                    <div>
                      <strong>Skills &amp; Interests:</strong> {details.skills_learning || '—'}
                    </div>
                  </div>
                )}

                {targetProfile.profile_type === 'professional' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                    <div>
                      <strong>Role:</strong> {targetProfile.profession || '—'}
                    </div>
                    <div>
                      <strong>Organization:</strong> {targetProfile.company_name || '—'}
                    </div>
                    <div>
                      <strong>Sector:</strong> {targetProfile.business_category || '—'}
                    </div>
                    <div>
                      <strong>Experience:</strong> {details.experience_years || '—'}
                    </div>
                    <div>
                      <strong>Core Expertise:</strong> {details.skills || '—'}
                    </div>
                  </div>
                )}

                {targetProfile.profile_type === 'business_owner' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Building2 size={15} color="#047857" />
                      <strong>{targetProfile.company_name || 'Enterprise'}</strong>
                    </div>
                    <div>
                      <strong>Category:</strong> {targetProfile.business_category || '—'}
                    </div>
                    <div>
                      <strong>Business Model:</strong> {targetProfile.business_type || '—'}
                    </div>
                    <div>
                      <strong>Stage / Team:</strong> {details.business_stage || '—'}
                    </div>
                    {targetProfile.services_offered && (
                      <div>
                        <strong>Services / Products:</strong> {targetProfile.services_offered}
                      </div>
                    )}
                    {targetProfile.business_description && (
                      <p style={{ margin: '6px 0 0', color: 'var(--color-text-secondary)' }}>
                        {targetProfile.business_description}
                      </p>
                    )}
                  </div>
                )}

                {targetProfile.profile_type === 'general' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                    {targetProfile.profession && (
                      <div>
                        <strong>Role / Profession:</strong> {targetProfile.profession}
                      </div>
                    )}
                    {targetProfile.company_name && (
                      <div>
                        <strong>Organization:</strong> {targetProfile.company_name}
                      </div>
                    )}
                    <div>
                      <strong>Community Focus:</strong> {details.community_interests || '—'}
                    </div>
                    <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
                      {details.bio || 'Active member of the Dharashiv Foundation community.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {Array.isArray(targetProfile.networking_interests) && targetProfile.networking_interests.length > 0 && (
            <div className="card">
              <div className="card-body">
                <h3 style={{ margin: '0 0 12px', fontSize: 16.5, fontWeight: 700 }}>Networking Interests</h3>
                <div className="chip-grid">
                  {targetProfile.networking_interests.map((tag) => (
                    <span key={tag} className="badge badge-orange" style={{ padding: '6px 12px', fontSize: 13 }}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <ImageEditorModal
        file={pendingCrop?.file || null}
        mode={pendingCrop?.mode || 'avatar'}
        uploading={Boolean(uploadingMedia)}
        onCancel={() => setPendingCrop(null)}
        onConfirm={(editedFile) => handleUploadProfileImage(editedFile, pendingCrop?.mode || 'avatar')}
      />

      {/* Edit Own Profile Modal */}
      <Modal isOpen={editOpen} onClose={() => setEditOpen(false)} title="Edit Member Profile" maxWidth={680}>
        {editForm && (
          <form onSubmit={handleSaveEdit}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number *</label>
                <input
                  type="tel"
                  className="form-control"
                  required
                  value={editForm.phone_number}
                  onChange={(e) => setEditForm({ ...editForm, phone_number: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Profile Type *</label>
                <select
                  className="form-control"
                  value={editForm.profile_type}
                  onChange={(e) => setEditForm({ ...editForm, profile_type: e.target.value })}
                >
                  {PROFILE_TYPES.map((pt) => (
                    <option key={pt.value} value={pt.value}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Unique Username *</label>
                <input
                  type="text"
                  className="form-control"
                  value={editForm.username}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                    })
                  }
                  placeholder="e.g., swapnil_naik"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Taluka / Region *</label>
                <input
                  type="text"
                  list="profile-taluka-suggestions"
                  className="form-control"
                  value={editForm.taluka}
                  onChange={(e) => setEditForm({ ...editForm, taluka: e.target.value })}
                  placeholder="Enter any taluka or region"
                />
                <datalist id="profile-taluka-suggestions">
                  {TALUKAS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
              <div className="form-group">
                <label className="form-label">Native Village</label>
                <input
                  type="text"
                  className="form-control"
                  value={editForm.native_village}
                  onChange={(e) => setEditForm({ ...editForm, native_village: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Current City</label>
                <input
                  type="text"
                  className="form-control"
                  value={editForm.current_city}
                  onChange={(e) => setEditForm({ ...editForm, current_city: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">District</label>
                <input
                  type="text"
                  className="form-control"
                  value={editForm.district}
                  onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                />
              </div>
            </div>

            {editForm.profile_type === 'student' && (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">College / Institution</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.details.institution}
                    onChange={(e) =>
                      setEditForm({ ...editForm, details: { ...editForm.details, institution: e.target.value } })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Course / Stream</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.details.course}
                    onChange={(e) =>
                      setEditForm({ ...editForm, details: { ...editForm.details, course: e.target.value } })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Expected Graduation Year</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.details.graduation_year}
                    onChange={(e) =>
                      setEditForm({ ...editForm, details: { ...editForm.details, graduation_year: e.target.value } })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Key Skills / Career Goal</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.details.skills_learning}
                    onChange={(e) =>
                      setEditForm({ ...editForm, details: { ...editForm.details, skills_learning: e.target.value } })
                    }
                  />
                </div>
              </div>
            )}

            {editForm.profile_type === 'professional' && (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Profession / Title</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.profession}
                    onChange={(e) => setEditForm({ ...editForm, profession: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Organization</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.company_name}
                    onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Industry Sector</label>
                  <select
                    className="form-control"
                    value={editForm.business_category}
                    onChange={(e) => setEditForm({ ...editForm, business_category: e.target.value })}
                  >
                    <option value="">Select Industry Sector</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Years of Experience</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.details.experience_years}
                    onChange={(e) =>
                      setEditForm({ ...editForm, details: { ...editForm.details, experience_years: e.target.value } })
                    }
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Core Expertise / Skills</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.details.skills}
                    onChange={(e) =>
                      setEditForm({ ...editForm, details: { ...editForm.details, skills: e.target.value } })
                    }
                  />
                </div>
              </div>
            )}

            {editForm.profile_type === 'business_owner' && (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Business Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.company_name}
                    onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Business Category</label>
                  <select
                    className="form-control"
                    value={editForm.business_category}
                    onChange={(e) => setEditForm({ ...editForm, business_category: e.target.value })}
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Business Model</label>
                  <select
                    className="form-control"
                    value={editForm.business_type}
                    onChange={(e) => setEditForm({ ...editForm, business_type: e.target.value })}
                  >
                    <option value="">Select Business Type</option>
                    <option value="B2B">B2B</option>
                    <option value="B2C">B2C</option>
                    <option value="B2B & B2C">B2B &amp; B2C</option>
                    <option value="Manufacturing">Manufacturing</option>
                    <option value="Retail / Wholesale">Retail / Wholesale</option>
                    <option value="Agribusiness">Agribusiness</option>
                    <option value="Services">Services</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Business Stage / Team Size</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.details.business_stage}
                    onChange={(e) =>
                      setEditForm({ ...editForm, details: { ...editForm.details, business_stage: e.target.value } })
                    }
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Products / Services Offered</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.services_offered}
                    onChange={(e) => setEditForm({ ...editForm, services_offered: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Business Description</label>
                  <textarea
                    className="form-control"
                    value={editForm.business_description}
                    onChange={(e) => setEditForm({ ...editForm, business_description: e.target.value })}
                  />
                </div>
              </div>
            )}

            {editForm.profile_type === 'general' && (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Role / Community Focus</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.profession}
                    onChange={(e) => setEditForm({ ...editForm, profession: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Areas You Support</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.details.community_interests}
                    onChange={(e) =>
                      setEditForm({ ...editForm, details: { ...editForm.details, community_interests: e.target.value } })
                    }
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Introduction / Bio</label>
                  <textarea
                    className="form-control"
                    value={editForm.details.bio}
                    onChange={(e) => setEditForm({ ...editForm, details: { ...editForm.details, bio: e.target.value } })}
                  />
                </div>
              </div>
            )}

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">LinkedIn Profile URL</label>
                <input
                  type="url"
                  className="form-control"
                  value={editForm.linkedin_url}
                  onChange={(e) => setEditForm({ ...editForm, linkedin_url: e.target.value })}
                  placeholder="https://linkedin.com/in/your-profile"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Website / Portfolio URL</label>
                <input
                  type="url"
                  className="form-control"
                  value={editForm.website_url}
                  onChange={(e) => setEditForm({ ...editForm, website_url: e.target.value })}
                  placeholder="https://yourwebsite.com"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Networking Interests</label>
              <div className="chip-grid">
                {NETWORKING_INTEREST_OPTIONS.map((tag) => {
                  const active = (editForm.networking_interests || []).includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`chip-btn ${active ? 'active' : ''}`}
                      onClick={() => {
                        const list = editForm.networking_interests || [];
                        setEditForm({
                          ...editForm,
                          networking_interests: active ? list.filter((t) => t !== tag) : [...list, tag]
                        });
                      }}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditOpen(false)}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </AppLayout>
  );
}
