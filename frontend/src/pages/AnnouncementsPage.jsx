import React, { useCallback, useEffect, useState } from 'react';
import { FileText, Image as ImageIcon, Megaphone, Plus, X } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import ImageEditorModal from '../components/ImageEditorModal';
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
  const [mediaFile, setMediaFile] = useState(null);
  const [rawImageToEdit, setRawImageToEdit] = useState(null);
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
      let mediaUrl = null;
      if (mediaFile) {
        const fd = new FormData();
        fd.append('uploadType', 'announcement_attachment');
        fd.append('file', mediaFile);
        const up = await api.upload('/storage/upload', fd);
        mediaUrl = up.fileUrl || up.url;
      }

      await api.post('/announcements', {
        title: title.trim(),
        content: content.trim(),
        priority,
        media_url: mediaUrl
      });
      setModalOpen(false);
      setTitle('');
      setContent('');
      setPriority('normal');
      setMediaFile(null);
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
          {announcements.map((a) => {
            const isPdf = a.media_url && a.media_url.toLowerCase().includes('.pdf');
            return (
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

                  {a.media_url && (
                    <div style={{ marginTop: 14 }}>
                      {isPdf ? (
                        <a
                          href={a.media_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <FileText size={15} /> View Attached PDF Circular
                        </a>
                      ) : (
                        <a href={a.media_url} target="_blank" rel="noreferrer" title="Click to view full image">
                          <img
                            src={a.media_url}
                            alt={a.title}
                            style={{
                              maxWidth: 320,
                              maxHeight: 200,
                              borderRadius: 10,
                              objectFit: 'cover',
                              border: '1px solid var(--color-border)'
                            }}
                          />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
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
          <div className="form-group">
            <label className="form-label">Attachment (Image or PDF)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <ImageIcon size={15} />
                <span>{mediaFile ? mediaFile.name : 'Choose Image or PDF'}</span>
                <input
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.type.startsWith('image/')) {
                      setRawImageToEdit(f);
                    } else {
                      setMediaFile(f);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {mediaFile && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMediaFile(null)}>
                  <X size={14} /> Remove
                </button>
              )}
            </div>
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

      <ImageEditorModal
        file={rawImageToEdit}
        mode="post"
        onCancel={() => setRawImageToEdit(null)}
        onConfirm={(editedFile) => {
          setMediaFile(editedFile);
          setRawImageToEdit(null);
        }}
      />
    </AppLayout>
  );
}
