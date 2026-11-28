import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiFetch, ApiError } from '../api/client';
import { setEventStatus } from '../api/events';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';

export interface OrganizerEvent {
  id: number;
  slug: string;
  title: string;
  starts_at?: string;
  date?: string;
  status: 'open' | 'closed';
  registered_count: number;
  capacity: number;
}

export interface LoadDashboardOptions {
  token: string | null;
  logout: () => Promise<void>;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export async function fetchOrganizerEvents(token: string): Promise<OrganizerEvent[]> {
  return apiFetch<OrganizerEvent[]>('/api/events', { token });
}

// eslint-disable-next-line react-refresh/only-export-components
export async function loadDashboardEvents({
  token,
  logout,
  navigate,
}: LoadDashboardOptions): Promise<{ events: OrganizerEvent[]; error: string | null }> {
  const forceRelogin = async () => {
    try {
      await logout();
    } catch {
      // Ignore logout cleanup failure before redirect
    }
    navigate('/login', { replace: true });
    return { events: [], error: null };
  };

  if (!token) {
    return forceRelogin();
  }

  try {
    const events = await fetchOrganizerEvents(token);
    return { events, error: null };
  } catch (err: unknown) {
    if (err instanceof ApiError && err.status === 401) {
      return forceRelogin();
    }
    if (err instanceof Error) {
      return { events: [], error: err.message };
    }
    return { events: [], error: 'Unable to load events.' };
  }
}

// eslint-disable-next-line react-refresh/only-export-components
export async function toggleEventStatusAction(
  token: string | null,
  eventId: number,
  currentStatus: 'open' | 'closed',
  setEventsState: React.Dispatch<React.SetStateAction<OrganizerEvent[]>>,
  setErrorState: (err: string | null) => void
): Promise<void> {
  if (!token) return;
  const newStatus = currentStatus === 'open' ? 'closed' : 'open';
  try {
    const updated = await setEventStatus(token, eventId, newStatus);
    setEventsState((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, status: updated.status } : e))
    );
  } catch (err: unknown) {
    if (err instanceof Error) {
      setErrorState(err.message);
    } else {
      setErrorState('Failed to update event status.');
    }
  }
}

function formatEventDate(event: OrganizerEvent): string {
  const raw = event.starts_at ?? event.date;
  if (!raw) {
    return 'Date TBD';
  }
  return raw.replace('T', ' ').slice(0, 16);
}

interface DashboardPageProps {
  initialEvents?: OrganizerEvent[];
}

export default function DashboardPage({ initialEvents }: DashboardPageProps) {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<OrganizerEvent[]>(initialEvents ?? []);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(initialEvents === undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialEvents !== undefined) {
      return;
    }

    let cancelled = false;

    void (async () => {
      const result = await loadDashboardEvents({ token, logout, navigate });
      if (!cancelled) {
        setEvents(result.events);
        setError(result.error);
        setLoadingEvents(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialEvents, token, logout, navigate]);

  const showEmpty = !loadingEvents && !error && events.length === 0;

  return (
    <AppShell mainClassName="dashboard-main">
      <div className="dashboard">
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
            }}
          >
            {error}
          </div>
        )}

        {showEmpty && (
          <section className="dashboard__empty" aria-label="Get started">
            <h1 className="dashboard__empty-title">Host your first seminar</h1>
            <p className="dashboard__empty-subtitle">
              Create an event to generate a registration page and attendee check-in list.
            </p>
            <Link to="/events/new" className="hero__btn hero__btn--primary">
              Create Event
            </Link>
          </section>
        )}

        <section className="dashboard__section" aria-labelledby="your-events-heading">
          <div className="dashboard__section-header">
            <h2 id="your-events-heading" className="dashboard__section-title">
              Your events
            </h2>
            {!showEmpty && !loadingEvents && (
              <Link to="/events/new" className="hero__btn hero__btn--primary">
                Create Event
              </Link>
            )}
          </div>

          {loadingEvents ? (
            <p className="dashboard__empty-note">Loading events...</p>
          ) : showEmpty ? (
            <p className="dashboard__empty-note">You have not created any events yet.</p>
          ) : (
            <div className="dashboard__grid">
              {events.map((event) => (
                <article key={event.id} className="dashboard__card">
                  <div className="dashboard__card-top">
                    <h3 className="dashboard__card-title">{event.title}</h3>
                    <span
                      className={
                        event.status === 'open'
                          ? 'dashboard__badge dashboard__badge--open'
                          : 'dashboard__badge dashboard__badge--closed'
                      }
                    >
                      {event.status}
                    </span>
                  </div>
                  <p className="dashboard__card-meta">{`Date: ${formatEventDate(event)}`}</p>
                  <p className="dashboard__card-meta">
                    {`Registered: ${event.registered_count}/${event.capacity}`}
                  </p>
                  <Link to={`/e/${event.slug}`} className="dashboard__card-share">
                    {`Share link (/e/${event.slug})`}
                  </Link>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: '8px',
                      paddingTop: '8px',
                      borderTop: '1px solid var(--color-border)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <Link
                        to={`/events/${event.id}/attendees`}
                        style={{
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          color: 'var(--color-primary)',
                          textDecoration: 'none',
                        }}
                      >
                        View Attendees
                      </Link>
                      <Link
                        to={`/events/${event.id}/check-in`}
                        style={{
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          color: 'var(--color-primary)',
                          textDecoration: 'none',
                        }}
                      >
                        Check-in
                      </Link>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void toggleEventStatusAction(
                          token,
                          event.id,
                          event.status,
                          setEvents,
                          setError
                        );
                      }}
                      className="hero__btn hero__btn--secondary"
                      style={{
                        minHeight: '28px',
                        padding: '0 10px',
                        fontSize: '0.8125rem',
                      }}
                    >
                      {event.status === 'open' ? 'Close Event' : 'Open Event'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
