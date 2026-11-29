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

export interface CreateEventPageProps {
  initialError?: string | null;
}

export default function CreateEventPage({ initialError }: CreateEventPageProps) {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [capacity, setCapacity] = useState<number | string>(50);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const errorDescribedBy = error ? 'create-event-error' : undefined;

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
      <div className="content-stack">
        <h1 className="page-title">
          Create Seminar Event
        </h1>

        {error && (
          <div id="create-event-error" role="alert" className="alert alert--error">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="form-grid">
          <div className="field">
            <label htmlFor="title" className="field__label">
              Title
            </label>
            <input
              id="title"
              type="text"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-describedby={errorDescribedBy}
              required
              className="field__input"
            />
          </div>

          <div className="field">
            <label htmlFor="description" className="field__label">
              Description (Optional)
            </label>
            <textarea
              id="description"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-describedby={errorDescribedBy}
              rows={3}
              className="field__input"
            />
          </div>

          <div className="field">
            <label htmlFor="location" className="field__label">
              Location
            </label>
            <input
              id="location"
              type="text"
              name="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-describedby={errorDescribedBy}
              required
              className="field__input"
            />
          </div>

          <div className="form-grid--pair">
            <div className="field">
              <label htmlFor="starts_at" className="field__label">
                Starts At
              </label>
              <input
                id="starts_at"
                type="datetime-local"
                name="starts_at"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                aria-describedby={errorDescribedBy}
                required
                className="field__input"
              />
            </div>

            <div className="field">
              <label htmlFor="ends_at" className="field__label">
                Ends At
              </label>
              <input
                id="ends_at"
                type="datetime-local"
                name="ends_at"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                aria-describedby={errorDescribedBy}
                required
                className="field__input"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="capacity" className="field__label">
              Capacity
            </label>
            <input
              id="capacity"
              type="number"
              name="capacity"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              aria-describedby={errorDescribedBy}
              required
              className="field__input"
            />
          </div>

          <div className="field">
            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting || undefined}
              className="hero__btn hero__btn--primary hero__btn--block"
            >
              {submitting ? 'Creating...' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
