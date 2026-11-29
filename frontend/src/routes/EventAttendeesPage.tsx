import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { listAttendees, resendTicket, type AttendeeItem } from '../api/events';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';

export interface HandleResendOptions {
  token: string | null;
  eventId: number;
  attendeeId: number;
  resendFn?: (token: string, eventId: number, registrationId: number) => Promise<{ email_status: string }>;
  setAttendeesState: React.Dispatch<React.SetStateAction<AttendeeItem[]>>;
  setErrorState: (err: string | null) => void;
  setMessageState: (msg: string | null) => void;
  setPendingAttendeeId?: (id: number | null) => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export function isResendPending(
  pendingAttendeeId: number | null,
  attendeeId: number
): boolean {
  return pendingAttendeeId === attendeeId;
}

// eslint-disable-next-line react-refresh/only-export-components
export function humanizeEmailStatus(status: string): string {
  if (status === 'sent') return 'Ticket email sent';
  if (status === 'failed') return 'Ticket email failed';
  if (status === 'skipped') return 'Ticket email delivery skipped';
  return 'Ticket email pending';
}

// eslint-disable-next-line react-refresh/only-export-components
export async function handleResendTicketAction({
  token,
  eventId,
  attendeeId,
  resendFn = resendTicket,
  setAttendeesState,
  setErrorState,
  setMessageState,
  setPendingAttendeeId,
}: HandleResendOptions): Promise<void> {
  if (!token) {
    setErrorState('Authentication required.');
    return;
  }

  setPendingAttendeeId?.(attendeeId);
  try {
    const res = await resendFn(token, eventId, attendeeId);
    setAttendeesState((prev) =>
      prev.map((a) =>
        a.id === attendeeId
          ? { ...a, email_status: res.email_status as AttendeeItem['email_status'] }
          : a
      )
    );
    setMessageState(`Ticket status updated to ${res.email_status}.`);
  } catch (err: unknown) {
    if (err instanceof Error) {
      setErrorState(err.message);
    } else {
      setErrorState('Failed to resend ticket.');
    }
  } finally {
    setPendingAttendeeId?.(null);
  }
}

interface EventAttendeesPageProps {
  initialAttendees?: AttendeeItem[];
  initialPendingAttendeeId?: number | null;
}

export default function EventAttendeesPage({
  initialAttendees,
  initialPendingAttendeeId,
}: EventAttendeesPageProps) {
  const { token } = useAuth();
  const { eventId } = useParams<{ eventId: string }>();
  const parsedEventId = Number(eventId) || 0;

  const [attendees, setAttendees] = useState<AttendeeItem[]>(initialAttendees ?? []);
  const [loading, setLoading] = useState(initialAttendees === undefined);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pendingAttendeeId, setPendingAttendeeId] = useState<number | null>(
    initialPendingAttendeeId ?? null
  );

  useEffect(() => {
    if (initialAttendees !== undefined || !token || !parsedEventId) {
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const data = await listAttendees(token, parsedEventId);
        if (!cancelled) {
          setAttendees(data);
          setLoading(false);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          if (err instanceof Error) {
            setError(err.message);
          } else {
            setError('Failed to load attendees.');
          }
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialAttendees, token, parsedEventId]);

  return (
    <AppShell mainClassName="dashboard-main">
      <div className="dashboard">
        <div>
          <Link
            to="/events"
            className="back-link"
          >
            ← Back to Events
          </Link>
          <h1 className="page-title">
            Event Attendees
          </h1>
        </div>

        {error && (
          <div role="alert" className="alert alert--error">
            {error}
          </div>
        )}

        {message && (
          <div role="status" className="alert alert--success">
            {message}
          </div>
        )}

        {loading ? (
          <p className="state-line">Loading attendees...</p>
        ) : attendees.length === 0 ? (
          <div className="surface state-empty">
            <p className="state-line">
              No attendees have registered for this event yet.
            </p>
          </div>
        ) : (
          <div className="surface data-table__wrap">
            <table className="data-table">
              <caption className="visually-hidden">Attendee roster</caption>
              <thead>
                <tr>
                  <th scope="col" className="data-table__head">Name</th>
                  <th scope="col" className="data-table__head">Email</th>
                  <th scope="col" className="data-table__head">Contact</th>
                  <th scope="col" className="data-table__head">Email Status</th>
                  <th scope="col" className="data-table__head">Check-in</th>
                  <th scope="col" className="data-table__head">Actions</th>
                </tr>
              </thead>
              <tbody>
                {attendees.map((attendee) => {
                  const resendPending = isResendPending(pendingAttendeeId, attendee.id);
                  const emailLabel = humanizeEmailStatus(attendee.email_status);
                  return (
                    <tr key={attendee.id}>
                      <td className="data-table__cell">
                        <strong>{attendee.full_name}</strong>
                        {attendee.organization && (
                          <span className="text-muted-sm">
                            {attendee.organization}
                          </span>
                        )}
                      </td>
                      <td className="data-table__cell">{attendee.email}</td>
                      <td className="data-table__cell">{attendee.contact_number}</td>
                      <td className="data-table__cell">
                        <span
                          className={`badge badge--${attendee.email_status}`}
                          aria-label={emailLabel}
                          title={emailLabel}
                        >
                          {attendee.email_status}
                        </span>
                      </td>
                      <td className="data-table__cell">
                        <span className={`badge ${attendee.checked_in_at ? 'badge--checked-in' : 'badge--pending'}`}>
                          {attendee.checked_in_at ? 'Checked in' : 'Not yet'}
                        </span>
                      </td>
                      <td className="data-table__cell">
                        <button
                          type="button"
                          disabled={resendPending}
                          aria-busy={resendPending || undefined}
                          onClick={() => {
                            setError(null);
                            setMessage(null);
                            void handleResendTicketAction({
                              token,
                              eventId: parsedEventId,
                              attendeeId: attendee.id,
                              setAttendeesState: setAttendees,
                              setErrorState: setError,
                              setMessageState: setMessage,
                              setPendingAttendeeId,
                            });
                          }}
                          className="hero__btn hero__btn--secondary hero__btn--sm"
                        >
                          Resend Ticket
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
