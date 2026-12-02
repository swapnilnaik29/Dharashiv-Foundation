import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, MapPin, Users } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { api } from '../config/api';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/format';

export default function EventsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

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

  const handleRegister = async (eventId) => {
    try {
      const res = await api.post(`/events/${eventId}/register`);
      showToast(res.alreadyRegistered ? 'You are already registered!' : 'Event registration confirmed!', 'success');
      loadEvents();
    } catch (err) {
      showToast(err.message || 'Unable to register for event.', 'error');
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
          {events.map((ev) => (
            <div key={ev.id} className="card">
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

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
                  <button
                    type="button"
                    disabled={ev.is_registered || (ev.capacity && (ev.attendees_count ?? 0) >= ev.capacity)}
                    className={`btn btn-sm ${ev.is_registered ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={() => handleRegister(ev.id)}
                  >
                    {ev.is_registered
                      ? 'Registered'
                      : ev.capacity && (ev.attendees_count ?? 0) >= ev.capacity
                        ? 'Registration Full'
                        : 'Register for Event'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
