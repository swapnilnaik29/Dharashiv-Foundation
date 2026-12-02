import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Plus } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import Modal from '../components/Modal';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/format';

export default function AnnouncementsPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState('normal');
  const [submitting, setSubmitting] = useState(false);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/announcements');
      setAnnouncements(res.announcements || []);
    } catch (err) {
      showToast(err.message || 'Unable to load announcements.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/announcements', { title: title.trim(), content: content.trim(), priority });
      setModalOpen(false);
      setTitle('');
      setContent('');
      setPriority('normal');
      showToast(
        isAdmin ? 'Announcement published!' : 'Notice submitted for administrator review.',
        'success'
      );
      loadAnnouncements();
    } catch (err) {
      showToast(err.message || 'Could not submit announcement.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout
      title="Announcements & Circulars"
      actions={
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
          <Plus size={15} /> {isAdmin ? 'Publish Notice' : 'Submit Community Notice'}
        </button>
      }
    >
      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
          </div>
        </div>
      ) : announcements.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <h3>No announcements available</h3>
            <p>Official foundation updates and regional circulars will appear here.</p>
          </div>
        </div>
      ) : (
        <div style={{ maxWidth: 840, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {announcements.map((a) => (
            <article key={a.id} className="card">
              <div className="card-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Megaphone size={17} color="#A83208" />
                    <h3 style={{ margin: 0, fontSize: 17.5, fontWeight: 700 }}>{a.title}</h3>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {a.priority === 'urgent' || a.priority === 'high' ? (
                      <span className="badge badge-error" style={{ textTransform: 'uppercase' }}>
                        {a.priority}
                      </span>
                    ) : null}
                    <span className="badge badge-orange">{formatDate(a.created_at)}</span>
                  </div>
                </div>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.65, color: 'var(--color-text-secondary)' }}>
                  {a.content}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isAdmin ? 'Publish Official Notice' : 'Submit Community Notice'}
      >
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Headline *</label>
            <input
              type="text"
              className="form-control"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Priority</label>
            <select className="form-control" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Message *</label>
            <textarea
              className="form-control"
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? 'Submitting...' : 'Submit Notice'}
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
