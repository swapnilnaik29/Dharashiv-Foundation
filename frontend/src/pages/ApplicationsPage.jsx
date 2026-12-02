import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import ResumeThumbnailCard from '../components/ResumeThumbnailCard';
import { api } from '../config/api';
import { useToast } from '../context/ToastContext';
import { APPLICATION_STATUSES } from '../config/constants';
import { formatDate } from '../utils/format';

export default function ApplicationsPage() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'received' ? 'received' : 'my';
  const { showToast } = useToast();

  const [tab, setTab] = useState(initialTab);
  const [myApps, setMyApps] = useState([]);
  const [receivedApps, setReceivedApps] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, rRes] = await Promise.all([
        api.get('/applications/mine'),
        api.get('/applications/received')
      ]);
      setMyApps(mRes.applications || []);
      setReceivedApps(rRes.applications || []);
    } catch (err) {
      showToast(err.message || 'Unable to load applications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (applicationId, status) => {
    try {
      await api.patch(`/applications/${applicationId}/status`, { status });
      setReceivedApps((prev) =>
        prev.map((a) => (a.id === applicationId ? { ...a, status } : a))
      );
      showToast('Application status updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update status.', 'error');
    }
  };

  const handleOpenResume = async (appId, storagePath, filename) => {
    try {
      const res = await api.post('/storage/download-url', {
        applicationId: appId,
        storagePath,
        filename,
        inline: true
      });
      const targetUrl = res.downloadUrl || res.signedUrl;
      if (targetUrl) window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message || 'Unable to open resume.', 'error');
    }
  };

  return (
    <AppLayout title="Applications">
      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${tab === 'my' ? 'active' : ''}`}
          onClick={() => setTab('my')}
        >
          My Applications ({myApps.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'received' ? 'active' : ''}`}
          onClick={() => setTab('received')}
        >
          Received Candidates ({receivedApps.length})
        </button>
      </div>

      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
          </div>
        </div>
      ) : tab === 'my' ? (
        myApps.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <h3>No applications submitted yet</h3>
              <p>Explore open roles in Jobs &amp; Careers and apply with your resume.</p>
              <Link to="/jobs" className="btn btn-primary">
                Browse Open Jobs
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {myApps.map((app) => (
              <div key={app.id} className="card">
                <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <Link to={`/jobs/${app.job_id}`} style={{ fontWeight: 700, fontSize: 16 }}>
                      {app.job?.title || 'Job Listing'}
                    </Link>
                    <div style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                      {app.job?.company_name} • Applied on {formatDate(app.created_at)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <span className="badge badge-info" style={{ textTransform: 'uppercase' }}>
                      {app.status}
                    </span>
                    <ResumeThumbnailCard
                      filename={app.resume_filename || 'Resume.pdf'}
                      subtitle="Click to open in Chrome"
                      onOpen={() => handleOpenResume(app.id, app.resume_storage_path, app.resume_filename)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : receivedApps.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <h3>No candidate applications received yet</h3>
            <p>Applications for jobs you post will appear here.</p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {receivedApps.map((app) => (
            <div key={app.id} className="card">
              <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                <div>
                  <Link to={`/profile/${app.applicant?.id}`} style={{ fontWeight: 700, fontSize: 16 }}>
                    {app.applicant?.full_name || 'Candidate'}
                  </Link>
                  <div style={{ fontSize: 13.5, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                    Applied for <strong>{app.job?.title}</strong> • {formatDate(app.created_at)}
                  </div>
                  {app.cover_letter && (
                    <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                      &ldquo;{app.cover_letter}&rdquo;
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <select
                    className="form-control"
                    style={{ width: 'auto' }}
                    value={app.status}
                    onChange={(e) => handleStatusChange(app.id, e.target.value)}
                  >
                    {APPLICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <ResumeThumbnailCard
                    filename={app.resume_filename || 'Resume.pdf'}
                    subtitle="Click to open in Chrome"
                    onOpen={() => handleOpenResume(app.id, app.resume_storage_path, app.resume_filename)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
