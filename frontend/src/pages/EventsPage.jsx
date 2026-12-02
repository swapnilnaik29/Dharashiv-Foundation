import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, MapPin, Trash2, Users } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import Modal from '../components/Modal';
import { api } from '../config/api';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/format';

export default function EventsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmEvent, setConfirmEvent] = useState(null);
  const [cancelEvent, setCancelEvent] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/events');
      setEvents(res.events || []);
    } catch (err) {
      showToast(err.message || 'Unable to load events.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleConfirmRegister = async () => {
    if (!confirmEvent) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/events/${confirmEvent.id}/register`);
      showToast(res.alreadyRegistered ? 'You are already registered!' : 'Event registration confirmed!', 'success');
      setConfirmEvent(null);
      loadEvents();
    } catch (err) {
      showToast(err.message || 'Unable to register for event.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelEvent) return;
    setSubmitting(true);
    try {
      await api.delete(`/events/${cancelEvent.id}/register`);
      showToast('Event registration cancelled.', 'info');
      setCancelEvent(null);
      loadEvents();
    } catch (err) {
      showToast(err.message || 'Unable to cancel registration.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout title="Community Events">
      {loading ? (
        <div className="card">
          <div className="empty-state">
            <div className="spinner" />
          </div>
        </div>
      ) : events.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <h3>No events scheduled yet</h3>
            <p>Check back soon for upcoming regional meetups and workshops.</p>
          </div>
        </div>
      ) : (
        <div className="grid-2">
          {events.map((ev) => {
            const isFull = Boolean(ev.capacity && (ev.attendees_count ?? 0) >= ev.capacity);
            return (
              <div key={ev.id} className="card" style={{ overflow: 'hidden' }}>
                {ev.banner_url && (
                  <a href={ev.banner_url} target="_blank" rel="noreferrer" title="Click to view full event image">
                    <img
                      src={ev.banner_url}
                      alt={ev.title}
                      style={{ width: '100%', height: 180, objectFit: 'cover', borderBottom: '1px solid var(--color-border-light)' }}
                    />
                  </a>
                )}
                <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{ev.title}</h3>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className={`badge ${ev.event_cost && ev.event_cost !== 'Free' ? 'badge-info' : 'badge-success'}`}>
                        {ev.event_cost || 'Free'}
                      </span>
                      {ev.is_registered && (
                        <span className="badge badge-success">
                          <Check size={12} /> Registered
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Calendar size={14} color="#A83208" /> {formatDateTime(ev.event_date)}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={14} color="#A83208" /> {ev.venue || ev.location}
                      {ev.taluka ? ` • ${ev.taluka}` : ''}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Users size={14} color="#A83208" /> {ev.attendees_count ?? ev.going_count ?? 0} / {ev.capacity || 100} registered
                    </span>
                  </div>

                  <p style={{ margin: '4px 0', fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
                    {ev.description}
                  </p>

                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8, flexWrap: 'wrap' }}>
                    {ev.is_registered ? (
                      <>
                        <span className="btn btn-secondary btn-sm" style={{ cursor: 'default' }}>
                          <Check size={14} /> Confirmed
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setCancelEvent(ev)}
                        >
                          <Trash2 size={14} /> Cancel Registration
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isFull}
                        className="btn btn-primary btn-sm"
                        onClick={() => setConfirmEvent(ev)}
                      >
                        {isFull ? 'Registration Full' : 'Register for Event'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Registration Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmEvent)}
        onClose={() => setConfirmEvent(null)}
        title="Confirm Event Registration"
      >
        {confirmEvent && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: 14.5 }}>
              Please confirm your registration for <strong>{confirmEvent.title}</strong>:
            </p>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--color-surface-hover)', fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div><strong>Date:</strong> {formatDateTime(confirmEvent.event_date)}</div>
              <div><strong>Venue:</strong> {confirmEvent.venue || confirmEvent.location}</div>
              <div><strong>Event Cost:</strong> {confirmEvent.event_cost || 'Free'}</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmEvent(null)} disabled={submitting}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleConfirmRegister} disabled={submitting}>
                {submitting ? 'Confirming...' : 'Confirm Registration'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Registration (Delete Confirmation) Modal */}
      <Modal
        isOpen={Boolean(cancelEvent)}
        onClose={() => setCancelEvent(null)}
        title="Cancel Event Registration"
      >
        {cancelEvent && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: 14.5 }}>
              Are you sure you want to delete your registration for <strong>{cancelEvent.title}</strong>?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setCancelEvent(null)} disabled={submitting}>
                Keep Registration
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmCancel} disabled={submitting}>
                {submitting ? 'Cancelling...' : 'Delete Registration'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
