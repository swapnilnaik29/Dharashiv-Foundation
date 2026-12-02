import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, MapPin, Trash2, Upload } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ResumeThumbnailCard from '../components/ResumeThumbnailCard';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { timeAgo } from '../utils/format';

export default function JobDetailsPage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resumeFile, setResumeFile] = useState(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [applying, setApplying] = useState(false);

  const localPreviewUrl = useMemo(() => {
    if (!resumeFile) return '';
    return URL.createObjectURL(resumeFile);
  }, [resumeFile]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const openSubmittedResume = async (app) => {
    try {
      const res = await api.post('/storage/download-url', {
        applicationId: app.id,
        storagePath: app.resume_storage_path,
        filename: app.resume_filename,
        inline: true
      });
      const url = res.downloadUrl || res.signedUrl;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message || 'Unable to open resume.', 'error');
    }
  };

  const loadJob = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/jobs/${id}`);
      setJob(res.job);
    } catch (err) {
      showToast(err.message || 'Job listing not found.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const handleApply = async (e) => {
    e.preventDefault();
    if (!resumeFile) {
      showToast('Please upload your resume (PDF, DOC, or DOCX).', 'error');
      return;
    }
    setApplying(true);
    try {
      const fd = new FormData();
      fd.append('uploadType', 'resume');
      fd.append('file', resumeFile);
      const uploadRes = await api.upload('/storage/upload', fd);

      await api.post(`/jobs/${job.id}/apply`, {
        resume_storage_path: uploadRes.storagePath,
        resume_filename: uploadRes.filename || resumeFile.name,
        cover_letter: coverLetter.trim()
      });

      showToast('Application submitted successfully!', 'success');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Unable to submit application.', 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleDeleteJob = async () => {
    if (!window.confirm('Delete this job listing?')) return;
    try {
      await api.delete(`/jobs/${job.id}`);
      showToast('Job deleted.', 'info');
      navigate('/jobs');
    } catch (err) {
      showToast(err.message || 'Unable to delete job.', 'error');
    }
  };

  const isPoster = job && (job.poster_id === user?.id || isAdmin);

  return (
    <AppLayout
      title={job?.title || 'Job Details'}
      actions={
        <Link to="/jobs" className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} /> All Jobs
        </Link>
      }
    >
      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
          </div>
        </div>
      ) : !job ? (
        <div className="card">
          <div className="empty-state">
            <h3>Job listing not found</h3>
          </div>
        </div>
      ) : (
        <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0, fontSize: 23, fontWeight: 800 }}>{job.title}</h2>
                    <span className="badge badge-orange">{job.job_type}</span>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-primary-rust)', marginTop: 4 }}>
                    {job.company_name}
                  </div>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={14} /> {job.location}
                      {job.taluka ? ` • ${job.taluka} Taluka` : ''}
                    </span>
                    {job.salary_range && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Briefcase size={14} /> {job.salary_range}
                      </span>
                    )}
                    <span>Posted {timeAgo(job.created_at)}</span>
                  </div>
                </div>

                {isPoster && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteJob}>
                    <Trash2 size={14} /> Delete Listing
                  </button>
                )}
              </div>

              <div style={{ marginTop: 22 }}>
                <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Role Description</h3>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>{job.description}</p>
              </div>

              {job.requirements && (
                <div style={{ marginTop: 18 }}>
                  <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Requirements</h3>
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>{job.requirements}</p>
                </div>
              )}
            </div>
          </div>

          {job.poster_id !== user?.id && (
            <div className="card">
              <div className="card-body">
                {job.has_applied ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>Application Submitted</h3>
                      <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14 }}>
                        Current Status:{' '}
                        <span className="badge badge-info" style={{ textTransform: 'uppercase' }}>
                          {job.my_application?.status || 'submitted'}
                        </span>
                      </p>
                    </div>
                    {job.my_application?.resume_storage_path && (
                      <ResumeThumbnailCard
                        filename={job.my_application.resume_filename || 'Resume.pdf'}
                        subtitle="Click to open in Chrome"
                        onOpen={() => openSubmittedResume(job.my_application)}
                      />
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleApply}>
                    <h3 style={{ margin: '0 0 14px', fontSize: 17 }}>Apply for this Position</h3>
                    <div className="form-group">
                      <label className="form-label">Upload Resume (PDF, DOC, DOCX) *</label>
                      <label className="btn btn-secondary" style={{ cursor: 'pointer', width: 'fit-content' }}>
                        <Upload size={15} />
                        <span>{resumeFile ? resumeFile.name : 'Choose Resume File'}</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,application/pdf"
                          style={{ display: 'none' }}
                          onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                        />
                      </label>
                      {resumeFile && (
                        <div style={{ marginTop: 10 }}>
                          <ResumeThumbnailCard
                            filename={resumeFile.name}
                            previewUrl={localPreviewUrl}
                            subtitle="Click to preview in Chrome"
                            onOpen={() => window.open(localPreviewUrl, '_blank', 'noopener,noreferrer')}
                          />
                        </div>
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label">Cover Note (Optional)</label>
                      <textarea
                        className="form-control"
                        value={coverLetter}
                        onChange={(e) => setCoverLetter(e.target.value)}
                        placeholder="Share why you are a strong fit for this role..."
                      />
                    </div>

                    <button type="submit" disabled={applying} className="btn btn-primary">
                      {applying ? 'Submitting Application...' : 'Submit Application'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
