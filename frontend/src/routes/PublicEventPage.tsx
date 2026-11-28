import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { ApiError } from '../api/client';
import {
  getPublicEvent,
  registerAttendee,
  type CreateRegistrationInput,
  type PublicEventDetail,
  type RegistrationReceiptItem,
} from '../api/public';
import PublicShell from '../components/PublicShell';

export interface PublicRegistrationFormState {
  full_name: string;
  email: string;
  organization?: string;
  contact_number: string;
}

export interface LoadPublicEventOptions {
  slug: string | undefined;
  getEventFn?: (slug: string) => Promise<PublicEventDetail>;
  setEvent: (event: PublicEventDetail | null) => void;
  setError: (error: string | null) => void;
  setLoading: (loading: boolean) => void;
}

export interface HandlePublicRegistrationSubmitOptions {
  slug: string | undefined;
  formData: PublicRegistrationFormState;
  registerFn?: (
    slug: string,
    payload: CreateRegistrationInput
  ) => Promise<RegistrationReceiptItem>;
  setReceipt: (receipt: RegistrationReceiptItem) => void;
  setError: (error: string | null) => void;
}

function formatScheduleTimestamp(raw: string): string {
  if (!raw) {
    return 'TBD';
  }
  return raw.replace('T', ' ').slice(0, 16);
}

// eslint-disable-next-line react-refresh/only-export-components
export async function loadPublicEvent({
  slug,
  getEventFn = getPublicEvent,
  setEvent,
  setError,
  setLoading,
}: LoadPublicEventOptions): Promise<void> {
  setLoading(true);

  if (!slug || !slug.trim()) {
    setEvent(null);
    setError('Event not found');
    setLoading(false);
    return;
  }

  try {
    const data = await getEventFn(slug);
    setEvent(data);
    setError(null);
  } catch (err: unknown) {
    setEvent(null);
    if (
      err instanceof ApiError &&
      (err.status === 404 || err.code === 'event_not_found')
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

// eslint-disable-next-line react-refresh/only-export-components
export async function handlePublicRegistrationSubmit({
  slug,
  formData,
  registerFn = registerAttendee,
  setReceipt,
  setError,
}: HandlePublicRegistrationSubmitOptions): Promise<void> {
  if (!slug || !slug.trim()) {
    setError('Event not found.');
    return;
  }

  const fullName = formData.full_name.trim();
  const email = formData.email.trim();
  const organization = formData.organization?.trim() ?? '';
  const contactNumber = formData.contact_number.trim();

  if (!fullName) {
    setError('Full name is required.');
    return;
  }
  if (!email || !email.includes('@')) {
    setError('A valid email address is required.');
    return;
  }
  if (!contactNumber) {
    setError('Contact number is required.');
    return;
  }

  try {
    const receipt = await registerFn(slug, {
      full_name: fullName,
      email,
      organization: organization || null,
      contact_number: contactNumber,
    });
    setError(null);
    setReceipt(receipt);
  } catch (err: unknown) {
    if (err instanceof ApiError) {
      if (err.code === 'already_registered') {
        setError('This email is already registered for this event.');
        return;
      }
      if (err.code === 'event_closed') {
        setError('Registration is closed because this event is closed.');
        return;
      }
      if (err.code === 'event_full') {
        setError('This event is full and has reached maximum capacity.');
        return;
      }
      if (err.code === 'validation_error' && err.details && err.details.length > 0) {
        setError(`${err.message}: ${err.details.map((d) => d.message).join(', ')}`);
        return;
      }
      setError(err.message);
      return;
    }

    if (err instanceof Error) {
      setError(err.message);
      return;
    }

    setError('Registration failed. Please check your details and try again.');
  }
}

export interface PublicEventViewProps {
  loading: boolean;
  event: PublicEventDetail | null;
  error: string | null;
  notFound?: boolean;
  receipt: RegistrationReceiptItem | null;
  formData: PublicRegistrationFormState;
  submitting: boolean;
  onFieldChange: (field: keyof PublicRegistrationFormState, value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

const inputStyle = {
  width: '100%',
  padding: '8px 12px',
  borderRadius: '6px',
  border: '1px solid var(--color-border)',
  fontSize: '1rem',
} as const;

export function PublicEventView({
  loading,
  event,
  error,
  notFound = false,
  receipt,
  formData,
  submitting,
  onFieldChange,
  onSubmit,
}: PublicEventViewProps) {
  const showNotFound = !loading && !event && (notFound || error === 'Event not found');

  return (
    <PublicShell>
      <div
        style={{
          maxWidth: '680px',
          width: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}
      >
        {loading ? (
          <p style={{ color: 'var(--color-muted)' }}>Loading event...</p>
        ) : showNotFound ? (
          <section
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: '12px',
              padding: '32px',
              textAlign: 'center',
            }}
          >
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 8px 0' }}>
              Event not found
            </h1>
            <p style={{ color: 'var(--color-muted)', margin: 0 }}>
              The seminar you are looking for does not exist or may have been removed.
            </p>
          </section>
        ) : !event ? (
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
            {error ?? 'Unable to load event.'}
          </div>
        ) : (
          <>
            <section
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: '12px',
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div className="dashboard__card-top">
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>
                  {event.title}
                </h1>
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

              {event.description && (
                <p style={{ margin: 0, lineHeight: 1.5, color: 'var(--color-text)' }}>
                  {event.description}
                </p>
              )}

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  paddingTop: '8px',
                  borderTop: '1px solid var(--color-border)',
                  fontSize: '0.9375rem',
                  color: 'var(--color-muted)',
                }}
              >
                <p style={{ margin: 0 }}>
                  <strong style={{ color: 'var(--color-text)' }}>Location:</strong>{' '}
                  {event.location}
                </p>
                <p style={{ margin: 0 }}>
                  <strong style={{ color: 'var(--color-text)' }}>Schedule:</strong>{' '}
                  {formatScheduleTimestamp(event.starts_at)} &ndash;{' '}
                  {formatScheduleTimestamp(event.ends_at)}
                </p>
                <p style={{ margin: 0 }}>
                  <strong style={{ color: 'var(--color-text)' }}>Availability:</strong>{' '}
                  {`${event.registered_count} / ${event.capacity} registered`}
                </p>
              </div>
            </section>

            {receipt ? (
              <section
                role="status"
                style={{
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '12px',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <h2 style={{ fontSize: '1.375rem', fontWeight: 700, margin: 0, color: '#166534' }}>
                  Registration Confirmed
                </h2>
                <p style={{ margin: 0, color: '#166534' }}>
                  Your registration for <strong>{receipt.event_title}</strong> has been received.
                </p>
                <div style={{ fontSize: '0.9375rem', color: 'var(--color-text)' }}>
                  <p style={{ margin: '4px 0' }}>
                    <strong>Attendee:</strong> {receipt.full_name}
                  </p>
                  <p style={{ margin: '4px 0' }}>
                    <strong>Email:</strong> {receipt.email}
                  </p>
                </div>
              </section>
            ) : (
              <section
                style={{
                  backgroundColor: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '12px',
                  padding: '24px',
                }}
              >
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 16px 0' }}>
                  Attendee Registration
                </h2>

                {event.status !== 'open' && (
                  <div
                    role="status"
                    style={{
                      backgroundColor: '#f1f5f9',
                      border: '1px solid var(--color-border)',
                      color: '#334155',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      fontSize: '0.875rem',
                      marginBottom: '16px',
                    }}
                  >
                    Registration for this event is closed.
                  </div>
                )}

                {event.status === 'open' && event.registered_count >= event.capacity && (
                  <div
                    role="status"
                    style={{
                      backgroundColor: '#fffbeb',
                      border: '1px solid #fde68a',
                      color: '#92400e',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      fontSize: '0.875rem',
                      marginBottom: '16px',
                    }}
                  >
                    This event has reached maximum capacity.
                  </div>
                )}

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

                <form
                  onSubmit={onSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
                >
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        marginBottom: '6px',
                      }}
                    >
                      Full Name
                    </label>
                    <input
                      type="text"
                      name="full_name"
                      value={formData.full_name}
                      onChange={(e) => onFieldChange('full_name', e.target.value)}
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        marginBottom: '6px',
                      }}
                    >
                      Email Address
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={(e) => onFieldChange('email', e.target.value)}
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        marginBottom: '6px',
                      }}
                    >
                      Organization (Optional)
                    </label>
                    <input
                      type="text"
                      name="organization"
                      value={formData.organization ?? ''}
                      onChange={(e) => onFieldChange('organization', e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        marginBottom: '6px',
                      }}
                    >
                      Contact Number
                    </label>
                    <input
                      type="tel"
                      name="contact_number"
                      value={formData.contact_number}
                      onChange={(e) => onFieldChange('contact_number', e.target.value)}
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ marginTop: '8px' }}>
                    <button
                      type="submit"
                      disabled={
                        submitting ||
                        event.status !== 'open' ||
                        event.registered_count >= event.capacity
                      }
                      className="hero__btn hero__btn--primary"
                      style={{ width: '100%' }}
                    >
                      {submitting ? 'Submitting...' : 'Submit Registration'}
                    </button>
                  </div>
                </form>
              </section>
            )}
          </>
        )}
      </div>
    </PublicShell>
  );
}

export interface PublicEventPageProps {
  initialEvent?: PublicEventDetail | null;
  initialReceipt?: RegistrationReceiptItem | null;
  initialError?: string | null;
  initialNotFound?: boolean;
}

export default function PublicEventPage({
  initialEvent,
  initialReceipt,
  initialError,
  initialNotFound,
}: PublicEventPageProps) {
  const { slug } = useParams<{ slug: string }>();

  const hasInitialState =
    initialEvent !== undefined || initialNotFound === true || initialError !== undefined;

  const [event, setEvent] = useState<PublicEventDetail | null>(initialEvent ?? null);
  const [loading, setLoading] = useState<boolean>(!hasInitialState);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [receipt, setReceipt] = useState<RegistrationReceiptItem | null>(
    initialReceipt ?? null
  );

  const [formData, setFormData] = useState<PublicRegistrationFormState>({
    full_name: '',
    email: '',
    organization: '',
    contact_number: '',
  });
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (hasInitialState) {
      return;
    }

    let cancelled = false;

    void loadPublicEvent({
      slug,
      setEvent: (next) => {
        if (!cancelled) {
          setEvent(next);
        }
      },
      setError: (nextErr) => {
        if (!cancelled) {
          setError(nextErr);
        }
      },
      setLoading: (nextLoading) => {
        if (!cancelled) {
          setLoading(nextLoading);
        }
      },
    });

    return () => {
      cancelled = true;
    };
  }, [hasInitialState, slug]);

  const onFieldChange = (field: keyof PublicRegistrationFormState, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await handlePublicRegistrationSubmit({
        slug,
        formData,
        setReceipt: (created) => {
          setReceipt(created);
          setEvent((prev) =>
            prev ? { ...prev, registered_count: prev.registered_count + 1 } : prev
          );
        },
        setError,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicEventView
      loading={loading}
      event={event}
      error={error}
      notFound={initialNotFound}
      receipt={receipt}
      formData={formData}
      submitting={submitting}
      onFieldChange={onFieldChange}
      onSubmit={onSubmit}
    />
  );
}
