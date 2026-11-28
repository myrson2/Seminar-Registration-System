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
}: HandleResendOptions): Promise<void> {
  if (!token) {
    setErrorState('Authentication required.');
    return;
  }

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
  }
}

interface EventAttendeesPageProps {
  initialAttendees?: AttendeeItem[];
}

export default function EventAttendeesPage({ initialAttendees }: EventAttendeesPageProps) {
  const { token } = useAuth();
  const { eventId } = useParams<{ eventId: string }>();
  const parsedEventId = Number(eventId) || 0;

  const [attendees, setAttendees] = useState<AttendeeItem[]>(initialAttendees ?? []);
  const [loading, setLoading] = useState(initialAttendees === undefined);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
      <div style={{ maxWidth: '960px', width: '100%', margin: '0 auto' }}>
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
            Event Attendees
          </h1>
        </div>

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
              marginBottom: '16px',
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              backgroundColor: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#166534',
              borderRadius: '8px',
              padding: '12px 16px',
              fontSize: '0.875rem',
              marginBottom: '16px',
            }}
          >
            {message}
          </div>
        )}

        {loading ? (
          <p style={{ color: 'var(--color-muted)' }}>Loading attendees...</p>
        ) : attendees.length === 0 ? (
          <div
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: '12px',
              padding: '32px',
              textAlign: 'center',
            }}
          >
            <p style={{ color: 'var(--color-muted)', margin: 0 }}>
              No attendees have registered for this event yet.
            </p>
          </div>
        ) : (
          <div
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: '12px',
              overflow: 'hidden',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: '#f8fafc' }}>
                  <th style={{ padding: '12px 16px', fontSize: '0.8125rem', color: 'var(--color-muted)' }}>Name</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.8125rem', color: 'var(--color-muted)' }}>Email</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.8125rem', color: 'var(--color-muted)' }}>Contact</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.8125rem', color: 'var(--color-muted)' }}>Email Status</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.8125rem', color: 'var(--color-muted)' }}>Check-in</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.8125rem', color: 'var(--color-muted)' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {attendees.map((attendee) => (
                  <tr key={attendee.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem', fontWeight: 600 }}>
                      {attendee.full_name}
                      {attendee.organization && (
                        <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-muted)' }}>
                          {attendee.organization}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>{attendee.email}</td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>{attendee.contact_number}</td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          backgroundColor:
                            attendee.email_status === 'sent'
                              ? '#dcfce7'
                              : attendee.email_status === 'failed'
                              ? '#fee2e2'
                              : '#f1f5f9',
                          color:
                            attendee.email_status === 'sent'
                              ? '#166534'
                              : attendee.email_status === 'failed'
                              ? '#991b1b'
                              : '#475569',
                        }}
                      >
                        {attendee.email_status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem', color: 'var(--color-muted)' }}>
                      {attendee.checked_in_at ? 'Checked in' : 'Not yet'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>
                      <button
                        type="button"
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
                          });
                        }}
                        className="hero__btn hero__btn--secondary"
                        style={{ minHeight: '28px', padding: '0 10px', fontSize: '0.75rem' }}
                      >
                        Resend Ticket
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
