import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { checkInAttendee, getEvent, type CheckInResult, type EventDetail } from '../api/events';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';

// eslint-disable-next-line react-refresh/only-export-components
export const CHECK_IN_ERROR_MESSAGES: Record<string, string> = {
  wrong_event: 'This ticket belongs to a different event',
  not_found: 'Ticket not found',
  validation_error: 'Invalid QR token',
  event_not_found: 'Event not found',
  invalid_token: 'Authentication required. Please sign in again.',
};

export interface LoadCheckInEventOptions {
  token: string | null;
  eventId: number;
  getEventFn?: (token: string, eventId: number) => Promise<EventDetail>;
  setEvent: (ev: EventDetail | null) => void;
  setError: (err: string | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => Promise<void>;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export async function loadCheckInEvent({
  token,
  eventId,
  getEventFn = getEvent,
  setEvent,
  setError,
  setLoading,
  logout,
  navigate,
}: LoadCheckInEventOptions): Promise<void> {
  const forceRelogin = async () => {
    try {
      await logout();
    } catch {
      // Ignore cleanup error
    }
    navigate('/login', { replace: true });
  };

  if (!token) {
    await forceRelogin();
    return;
  }

  setLoading(true);
  try {
    const ev = await getEventFn(token, eventId);
    setEvent(ev);
    setError(null);
  } catch (err: unknown) {
    setEvent(null);
    if (err instanceof ApiError && err.status === 401) {
      await forceRelogin();
      return;
    }
    if (
      (err instanceof ApiError && (err.status === 404 || err.code === 'event_not_found')) ||
      (err instanceof Error && err.message.toLowerCase().includes('not found'))
    ) {
      setError('Event not found');
    } else if (err instanceof Error) {
      setError(err.message);
    } else {
      setError('Unable to load event.');
    }
  } finally {
    setLoading(false);
  }
}

export interface HandleCheckInActionOptions {
  token: string | null;
  eventId: number;
  qrToken: string;
  checkInFn?: (token: string, eventId: number, qrToken: string) => Promise<CheckInResult>;
  setResultState: (result: CheckInResult | null) => void;
  setErrorState: (err: string | null) => void;
  clearInputState?: () => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export async function handleCheckInAction({
  token,
  eventId,
  qrToken,
  checkInFn = checkInAttendee,
  setResultState,
  setErrorState,
  clearInputState,
}: HandleCheckInActionOptions): Promise<void> {
  setErrorState(null);

  if (!token) {
    setErrorState('Authentication required. Please sign in again.');
    return;
  }

  const trimmed = qrToken.trim();
  if (!trimmed) {
    setErrorState('Invalid QR token');
    return;
  }

  try {
    const result = await checkInFn(token, eventId, trimmed);
    setResultState(result);
    if (clearInputState) {
      clearInputState();
    }
  } catch (err: unknown) {
    if (err instanceof ApiError && err.code && CHECK_IN_ERROR_MESSAGES[err.code]) {
      setErrorState(CHECK_IN_ERROR_MESSAGES[err.code]);
    } else if (err instanceof ApiError && err.status === 422) {
      setErrorState('Invalid QR token');
    } else if (err instanceof ApiError && err.status === 404) {
      setErrorState('Ticket not found');
    } else if (err instanceof ApiError && err.status === 409) {
      setErrorState('This ticket belongs to a different event');
    } else if (err instanceof Error) {
      setErrorState(err.message);
    } else {
      setErrorState('Check-in failed. Please try again.');
    }
  }
}

function formatCheckInTime(raw: string): string {
  if (!raw) return '';
  return raw.replace('T', ' ').slice(0, 16);
}

interface CheckInPageProps {
  initialEvent?: EventDetail;
  initialResult?: CheckInResult;
}

export default function CheckInPage({ initialEvent, initialResult }: CheckInPageProps) {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const { eventId } = useParams<{ eventId: string }>();
  const parsedEventId = Number(eventId) || 0;

  const [event, setEvent] = useState<EventDetail | null>(initialEvent ?? null);
  const [loading, setLoading] = useState(initialEvent === undefined);
  const [pageError, setPageError] = useState<string | null>(null);

  const [tokenInput, setTokenInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);
  const [checkInResult, setCheckInResult] = useState<CheckInResult | null>(initialResult ?? null);

  useEffect(() => {
    if (initialEvent !== undefined || !parsedEventId) {
      return;
    }

    let cancelled = false;
    void (async () => {
      await loadCheckInEvent({
        token,
        eventId: parsedEventId,
        setEvent: (ev) => {
          if (!cancelled) setEvent(ev);
        },
        setError: (err) => {
          if (!cancelled) setPageError(err);
        },
        setLoading: (l) => {
          if (!cancelled) setLoading(l);
        },
        logout,
        navigate,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [initialEvent, token, parsedEventId, logout, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setCheckInError(null);

    await handleCheckInAction({
      token,
      eventId: parsedEventId,
      qrToken: tokenInput,
      setResultState: setCheckInResult,
      setErrorState: setCheckInError,
      clearInputState: () => setTokenInput(''),
    });

    setSubmitting(false);
  };

  return (
    <AppShell mainClassName="dashboard-main">
      <div style={{ maxWidth: '640px', width: '100%', margin: '0 auto' }}>
        <div style={{ marginBottom: '24px' }}>
          <Link
            to="/events"
            style={{
              fontSize: '0.875rem',
              color: 'var(--color-muted)',
              textDecoration: 'none',
              display: 'inline-block',
              marginBottom: '12px',
            }}
          >
            ← Back to Events
          </Link>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>
            {event ? `Check-in: ${event.title}` : 'Attendee Check-in'}
          </h1>
        </div>

        {pageError && (
          <div
            role="alert"
            style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              borderRadius: '8px',
              padding: '12px 16px',
              fontSize: '0.875rem',
              marginBottom: '16px',
            }}
          >
            {pageError}
          </div>
        )}

        {loading ? (
          <p style={{ color: 'var(--color-muted)' }}>Loading event details...</p>
        ) : pageError === 'Event not found' ? null : (
          <div>
            <div
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: '12px',
                padding: '24px',
                marginBottom: '24px',
              }}
            >
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label
                    htmlFor="qr-token-input"
                    style={{
                      display: 'block',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      marginBottom: '6px',
                    }}
                  >
                    Ticket Token (Scan or Type)
                  </label>
                  <input
                    id="qr-token-input"
                    type="text"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Enter ticket UUID token..."
                    autoFocus
                    autoComplete="off"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--color-border)',
                      fontSize: '0.9375rem',
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="hero__btn hero__btn--primary"
                  style={{
                    width: '100%',
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    opacity: submitting ? 0.7 : 1,
                  }}
                >
                  {submitting ? 'Verifying...' : 'Check In Attendee'}
                </button>
              </form>
            </div>

            {checkInError && (
              <div
                role="alert"
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#dc2626',
                  borderRadius: '8px',
                  padding: '12px 16px',
                  fontSize: '0.875rem',
                  marginBottom: '16px',
                }}
              >
                {checkInError}
              </div>
            )}

            {checkInResult && (
              <div
                style={{
                  backgroundColor: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '12px',
                  padding: '24px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 700 }}>
                    {checkInResult.result === 'checked_in' ? 'Check-in Confirmed' : 'Already Checked In'}
                  </h3>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: '999px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      backgroundColor:
                        checkInResult.result === 'checked_in' ? '#dcfce7' : '#fef3c7',
                      color:
                        checkInResult.result === 'checked_in' ? '#166534' : '#92400e',
                    }}
                  >
                    {checkInResult.result === 'checked_in' ? 'checked_in' : 'already_checked_in'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px', fontSize: '0.875rem' }}>
                  <p style={{ margin: 0 }}>
                    <strong style={{ color: 'var(--color-muted)' }}>Attendee: </strong>
                    <span style={{ fontWeight: 600 }}>{checkInResult.attendee.full_name}</span>
                  </p>
                  <p style={{ margin: 0 }}>
                    <strong style={{ color: 'var(--color-muted)' }}>Email: </strong>
                    <span>{checkInResult.attendee.email}</span>
                  </p>
                  <p style={{ margin: 0 }}>
                    <strong style={{ color: 'var(--color-muted)' }}>Checked In At: </strong>
                    <span>{formatCheckInTime(checkInResult.checked_in_at)}</span>
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
