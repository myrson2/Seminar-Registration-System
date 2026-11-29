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
export function isRegistrationLocked(
  status: 'open' | 'closed',
  registeredCount: number,
  capacity: number
): boolean {
  return status !== 'open' || registeredCount >= capacity;
}

// eslint-disable-next-line react-refresh/only-export-components
export function ticketDeliveryLabel(emailStatus: string): string {
  if (emailStatus === 'sent') return 'Ticket email sent';
  if (emailStatus === 'failed') return 'Ticket email failed';
  if (emailStatus === 'skipped') return 'Ticket email delivery skipped';
  return 'Ticket email pending';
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
  const isLocked = event
    ? isRegistrationLocked(event.status, event.registered_count, event.capacity)
    : false;
  const errorDescribedBy = error ? 'public-registration-error' : undefined;

  return (
    <PublicShell>
      <div className="content-stack">
        {loading ? (
          <p className="state-line">Loading event...</p>
        ) : showNotFound ? (
          <section className="surface state-empty">
            <h1 className="dashboard__empty-title">
              Event not found
            </h1>
            <p className="state-line">
              The seminar you are looking for does not exist or may have been removed.
            </p>
          </section>
        ) : !event ? (
          <div role="alert" className="alert alert--error">
            {error ?? 'Unable to load event.'}
          </div>
        ) : (
          <>
            <section className="surface form-grid">
              <div className="dashboard__card-top">
                <h1 className="page-title">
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
                <p className="detail-row">
                  {event.description}
                </p>
              )}

              <div className="detail-stack">
                <p className="detail-row">
                  <strong>Location:</strong>{' '}
                  {event.location}
                </p>
                <p className="detail-row">
                  <strong>Schedule:</strong>{' '}
                  {formatScheduleTimestamp(event.starts_at)} &ndash;{' '}
                  {formatScheduleTimestamp(event.ends_at)}
                </p>
                <p className="detail-row">
                  <strong>Availability:</strong>{' '}
                  {`${event.registered_count} / ${event.capacity} registered`}
                </p>
              </div>
            </section>

            {receipt ? (
              <section
                role="status"
                aria-label={ticketDeliveryLabel(receipt.email_status)}
                className="surface alert--success form-grid"
              >
                <h2 className="section-title">
                  Registration Confirmed
                </h2>
                <p className="detail-row">
                  Your registration for <strong>{receipt.event_title}</strong> has been received.
                </p>
                <div className="detail-stack">
                  <p className="detail-row">
                    <strong>Attendee:</strong> {receipt.full_name}
                  </p>
                  <p className="detail-row">
                    <strong>Email:</strong> {receipt.email}
                  </p>
                </div>
              </section>
            ) : (
              <section className="surface">
                <h2 className="section-title">
                  Attendee Registration
                </h2>

                {event.status !== 'open' && (
                  <div role="status" className="alert alert--neutral">
                    Registration for this event is closed.
                  </div>
                )}

                {event.status === 'open' && event.registered_count >= event.capacity && (
                  <div role="status" className="alert alert--warning">
                    This event has reached maximum capacity.
                  </div>
                )}

                {error && (
                  <div id="public-registration-error" role="alert" className="alert alert--error">
                    {error}
                  </div>
                )}

                <form onSubmit={onSubmit} className="form-grid">
                  <div className="field">
                    <label htmlFor="full_name" className="field__label">
                      Full Name
                    </label>
                    <input
                      id="full_name"
                      type="text"
                      name="full_name"
                      value={formData.full_name}
                      onChange={(e) => onFieldChange('full_name', e.target.value)}
                      disabled={submitting || isLocked}
                      aria-describedby={errorDescribedBy}
                      required
                      className="field__input"
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="email" className="field__label">
                      Email Address
                    </label>
                    <input
                      id="email"
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={(e) => onFieldChange('email', e.target.value)}
                      disabled={submitting || isLocked}
                      aria-describedby={errorDescribedBy}
                      required
                      className="field__input"
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="organization" className="field__label">
                      Organization (Optional)
                    </label>
                    <input
                      id="organization"
                      type="text"
                      name="organization"
                      value={formData.organization ?? ''}
                      onChange={(e) => onFieldChange('organization', e.target.value)}
                      disabled={submitting || isLocked}
                      aria-describedby={errorDescribedBy}
                      className="field__input"
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="contact_number" className="field__label">
                      Contact Number
                    </label>
                    <input
                      id="contact_number"
                      type="tel"
                      name="contact_number"
                      value={formData.contact_number}
                      onChange={(e) => onFieldChange('contact_number', e.target.value)}
                      disabled={submitting || isLocked}
                      aria-describedby={errorDescribedBy}
                      required
                      className="field__input"
                    />
                  </div>

                  <div className="field">
                    <button
                      type="submit"
                      disabled={submitting || isLocked}
                      aria-busy={submitting || undefined}
                      className="hero__btn hero__btn--primary hero__btn--block"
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
