import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, MapPin, Plus, Search } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import Modal from '../components/Modal';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEFAULT_CATEGORIES, JOB_TYPES, TALUKAS } from '../config/constants';
import { timeAgo } from '../utils/format';

export default function JobsPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [taluka, setTaluka] = useState('');
  const [jobType, setJobType] = useState('');
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

  const [postOpen, setPostOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    company_name: '',
    location: '',
    taluka: '',
    job_type: 'Full-time',
    category: '',
    salary_range: '',
    description: '',
    requirements: ''
  });

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => {
        if (res.categories?.length) setCategories(res.categories.map((c) => c.name));
      })
      .catch(() => {});
  }, []);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (taluka) params.set('taluka', taluka);
      if (jobType) params.set('jobType', jobType);
      const res = await api.get(`/jobs?${params.toString()}`);
      setJobs(res.jobs || []);
    } catch (err) {
      showToast(err.message || 'Unable to load job listings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [q, taluka, jobType, showToast]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const openModal = () => {
    setForm((prev) => ({
      ...prev,
      company_name: profile?.company_name || '',
      taluka: profile?.taluka || ''
    }));
    setPostOpen(true);
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/jobs', form);
      setPostOpen(false);
      setForm({
        title: '',
        company_name: '',
        location: '',
        taluka: '',
        job_type: 'Full-time',
        category: '',
        salary_range: '',
        description: '',
        requirements: ''
      });
      showToast('Job opening posted!', 'success');
      loadJobs();
    } catch (err) {
      showToast(err.message || 'Unable to post job.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Jobs & Careers"
      actions={
        <button type="button" className="btn btn-primary btn-sm" onClick={openModal}>
          <Plus size={16} /> Post a Job
        </button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="card">
          <div className="card-body" style={{ padding: 16 }}>
            <div className="grid-3">
              <div style={{ position: 'relative' }}>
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
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search role, company, or skill..."
                />
              </div>

              <select className="form-control" value={taluka} onChange={(e) => setTaluka(e.target.value)}>
                <option value="">All Talukas</option>
                {TALUKAS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select className="form-control" value={jobType} onChange={(e) => setJobType(e.target.value)}>
                <option value="">All Job Types</option>
                {JOB_TYPES.map((jt) => (
                  <option key={jt} value={jt}>
                    {jt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="card">
            <div className="empty-state">
              <div className="spinner" />
            </div>
          </div>
        ) : jobs.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <h3>No active job listings found</h3>
              <p>Try clearing filters or post a new opportunity for the Dharashiv community.</p>
            </div>
          </div>
        ) : (
          <div className="grid-2">
            {jobs.map((job) => (
              <div key={job.id} className="card card-interactive">
                <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{job.title}</h3>
                      <div style={{ fontSize: 14, color: 'var(--color-primary-rust)', fontWeight: 600, marginTop: 2 }}>
                        {job.company_name}
                      </div>
                    </div>
                    <span className="badge badge-orange">{job.job_type}</span>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={14} /> {job.location}
                      {job.taluka ? ` (${job.taluka})` : ''}
                    </span>
                    {job.salary_range && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Briefcase size={14} /> {job.salary_range}
                      </span>
                    )}
                  </div>

                  <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                    {job.description?.slice(0, 130)}
                    {job.description?.length > 130 ? '...' : ''}
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 'auto',
                      paddingTop: 10,
                      borderTop: '1px solid var(--color-border-light)'
                    }}
                  >
                    <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      Posted {timeAgo(job.created_at)} • {job.applications_count || 0} applicants
                    </span>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {job.has_applied && <span className="badge badge-success">Applied</span>}
                      <Link to={`/jobs/${job.id}`} className="btn btn-primary btn-sm">
                        View &amp; Apply
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal isOpen={postOpen} onClose={() => setPostOpen(false)} title="Post a Job Opportunity" maxWidth={640}>
        <form onSubmit={handleCreateJob}>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Job Title *</label>
              <input
                type="text"
                className="form-control"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Accounts Executive"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Company Name *</label>
              <input
                type="text"
                className="form-control"
                required
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Location *</label>
              <input
                type="text"
                className="form-control"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g., MIDC Dharashiv"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Taluka</label>
              <select className="form-control" value={form.taluka} onChange={(e) => setForm({ ...form, taluka: e.target.value })}>
                <option value="">Any / Regional</option>
                {TALUKAS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Job Type</label>
              <select
                className="form-control"
                value={form.job_type}
                onChange={(e) => setForm({ ...form, job_type: e.target.value })}
              >
                {JOB_TYPES.map((jt) => (
                  <option key={jt} value={jt}>
                    {jt}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Industry Category</label>
              <select
                className="form-control"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="">General</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Salary / Compensation Range</label>
            <input
              type="text"
              className="form-control"
              value={form.salary_range}
              onChange={(e) => setForm({ ...form, salary_range: e.target.value })}
              placeholder="e.g., Rs 20,000 - Rs 35,000 / month"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Role Description *</label>
            <textarea
              className="form-control"
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Requirements / Qualifications</label>
            <textarea
              className="form-control"
              value={form.requirements}
              onChange={(e) => setForm({ ...form, requirements: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setPostOpen(false)}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? 'Posting...' : 'Publish Job'}
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
