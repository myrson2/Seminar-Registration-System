import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { createEvent, type CreateEventInput, type EventDetail } from '../api/events';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';

export interface CreateEventFormState {
  title: string;
  description?: string;
  location: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
}

export interface HandleSubmitOptions {
  token: string | null;
  formData: CreateEventFormState;
  createEventFn?: (token: string, payload: CreateEventInput) => Promise<EventDetail>;
  navigate: (to: string) => void;
  setError: (error: string | null) => void;
}

function normalizeDateTime(val: string): string {
  // If user inputs "2026-12-05T09:00", append ":00" if seconds are omitted
  if (val.length === 16) {
    return `${val}:00`;
  }
  return val;
}

// eslint-disable-next-line react-refresh/only-export-components
export async function handleCreateEventSubmit({
  token,
  formData,
  createEventFn = createEvent,
  navigate,
  setError,
}: HandleSubmitOptions): Promise<void> {
  if (!token) {
    setError('Authentication required. Please sign in again.');
    return;
  }

  if (!formData.title.trim()) {
    setError('Title is required.');
    return;
  }
  if (!formData.location.trim()) {
    setError('Location is required.');
    return;
  }
  if (!formData.starts_at || !formData.ends_at) {
    setError('Start and end times are required.');
    return;
  }

  const starts = new Date(formData.starts_at);
  const ends = new Date(formData.ends_at);
  if (ends <= starts) {
    setError('End time must be after start time.');
    return;
  }

  if (formData.capacity <= 0) {
    setError('Capacity must be greater than 0.');
    return;
  }

  try {
    const payload: CreateEventInput = {
      title: formData.title.trim(),
      description: formData.description?.trim() || null,
      location: formData.location.trim(),
      starts_at: normalizeDateTime(formData.starts_at),
      ends_at: normalizeDateTime(formData.ends_at),
      capacity: Number(formData.capacity),
    };

    await createEventFn(token, payload);
    navigate('/events');
  } catch (err: unknown) {
    if (err instanceof Error) {
      setError(err.message);
    } else {
      setError('Failed to create event. Please check inputs and try again.');
    }
  }
}

export default function CreateEventPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [capacity, setCapacity] = useState<number | string>(50);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await handleCreateEventSubmit({
        token,
        formData: {
          title,
          description,
          location,
          starts_at: startsAt,
          ends_at: endsAt,
          capacity: Number(capacity),
        },
        navigate,
        setError,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell mainClassName="dashboard-main">
      <div style={{ maxWidth: '600px', width: '100%', margin: '0 auto' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '24px' }}>
          Create Seminar Event
        </h1>

        {error && (
          <div
            role="alert"
            style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              borderRadius: '8px',
              padding: '12px 16px',
              fontSize: '0.875rem',
              marginBottom: '20px',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '6px' }}>
              Title
            </label>
            <input
              type="text"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                fontSize: '1rem',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '6px' }}>
              Description (Optional)
            </label>
            <textarea
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                fontSize: '1rem',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '6px' }}>
              Location
            </label>
            <input
              type="text"
              name="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                fontSize: '1rem',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '6px' }}>
                Starts At
              </label>
              <input
                type="datetime-local"
                name="starts_at"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  fontSize: '1rem',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '6px' }}>
                Ends At
              </label>
              <input
                type="datetime-local"
                name="ends_at"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  fontSize: '1rem',
                }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '6px' }}>
              Capacity
            </label>
            <input
              type="number"
              name="capacity"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                fontSize: '1rem',
              }}
            />
          </div>

          <div style={{ marginTop: '12px' }}>
            <button
              type="submit"
              disabled={submitting}
              className="hero__btn hero__btn--primary"
              style={{ width: '100%' }}
            >
              {submitting ? 'Creating...' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
