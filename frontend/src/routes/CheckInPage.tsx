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
export function humanizeCheckInResult(result: string): string {
  return result === 'already_checked_in' ? 'Already checked in' : 'Checked in';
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
  setResultState(null);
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
  initialError?: string | null;
}

export default function CheckInPage({
  initialEvent,
  initialResult,
  initialError,
}: CheckInPageProps) {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const { eventId } = useParams<{ eventId: string }>();
  const parsedEventId = Number(eventId) || 0;

  const [event, setEvent] = useState<EventDetail | null>(initialEvent ?? null);
  const [loading, setLoading] = useState(initialEvent === undefined);
  const [pageError, setPageError] = useState<string | null>(null);

  const [tokenInput, setTokenInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(initialError ?? null);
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
      <div className="content-stack">
        <div>
          <Link
            to="/events"
            className="back-link"
          >
            ← Back to Events
          </Link>
          <h1 className="page-title">
            {event ? `Check-in: ${event.title}` : 'Attendee Check-in'}
          </h1>
        </div>

        {pageError && (
          <div role="alert" className="alert alert--error">
            {pageError}
          </div>
        )}

        {loading ? (
          <p className="state-line">Loading event details...</p>
        ) : pageError === 'Event not found' ? null : (
          <div>
            <div className="surface">
              <form onSubmit={handleSubmit} className="form-grid">
                <div className="field">
                  <label
                    htmlFor="qr-token-input"
                    className="field__label"
                  >
                    Ticket Token (Scan or Type)
                  </label>
                  <input
                    id="qr-token-input"
                    type="text"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Enter ticket UUID token..."
                    autoComplete="off"
                    aria-describedby={checkInError ? 'checkin-error' : undefined}
                    className="field__input"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting || undefined}
                  className="hero__btn hero__btn--primary hero__btn--block"
                >
                  {submitting ? 'Verifying...' : 'Check In Attendee'}
                </button>
              </form>
            </div>

            {checkInError && (
              <div id="checkin-error" role="alert" className="alert alert--error">
                {checkInError}
              </div>
            )}

            {checkInResult && (
              <div
                role="status"
                aria-live="polite"
                className="surface result-card"
              >
                <div className="action-row">
                  <h3 className="section-title">
                    {checkInResult.result === 'checked_in' ? 'Check-in Confirmed' : 'Already Checked In'}
                  </h3>
                  <span
                    className={`badge ${
                      checkInResult.result === 'checked_in' ? 'badge--checked-in' : 'badge--already-checked-in'
                    }`}
                  >
                    {humanizeCheckInResult(checkInResult.result)}
                  </span>
                </div>

                <div className="detail-stack">
                  <p className="detail-row">
                    <strong>Attendee: </strong>
                    <span>{checkInResult.attendee.full_name}</span>
                  </p>
                  <p className="detail-row">
                    <strong>Email: </strong>
                    <span>{checkInResult.attendee.email}</span>
                  </p>
                  <p className="detail-row">
                    <strong>Checked In At: </strong>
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
