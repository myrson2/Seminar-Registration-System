import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ApiError } from '../api/client';
import type { PublicEventDetail, RegistrationReceiptItem } from '../api/public';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';
import PublicEventPage, {
  PublicEventView,
  loadPublicEvent,
  handlePublicRegistrationSubmit,
  isRegistrationLocked,
  ticketDeliveryLabel,
  type PublicRegistrationFormState,
} from './PublicEventPage';

const sampleOpenEvent: PublicEventDetail = {
  slug: 'k7f2q9ab',
  title: 'Distributed AI Systems Seminar',
  description: 'Hands-on architecture walkthrough for scalable inference.',
  location: 'Engineering Hall Room 204',
  starts_at: '2026-12-10T09:00:00',
  ends_at: '2026-12-10T12:00:00',
  capacity: 3,
  status: 'open',
  registered_count: 2,
};

const emptyForm: PublicRegistrationFormState = {
  full_name: '',
  email: '',
  organization: '',
  contact_number: '',
};

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: { uid: '1', email: 'organizer@example.com' },
    token: 'tok',
    loading: false,
    loginWithGoogle: async () => {},
    logout: async () => {},
    ...overrides,
  };
}

describe('PublicEventPage & PublicEventView (FR-8)', () => {
  it('renders open event details, naive local schedule, capacity count, and enabled registration form without organizer chrome', () => {
    const html = renderToString(
      <AuthContext.Provider value={createAuthValue()}>
        <MemoryRouter initialEntries={['/e/k7f2q9ab']}>
          <Routes>
            <Route
              path="/e/:slug"
              element={<PublicEventPage initialEvent={sampleOpenEvent} />}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(html).toContain('Seminar Hub');
    expect(html).toContain('Distributed AI Systems Seminar');
    expect(html).toContain('Hands-on architecture walkthrough for scalable inference.');
    expect(html).toContain('Engineering Hall Room 204');
    expect(html).toContain('2026-12-10 09:00');
    expect(html).toContain('2026-12-10 12:00');
    expect(html).toContain('open');
    expect(html).toContain('2 / 3 registered');

    expect(html).toContain('for="full_name"');
    expect(html).toContain('id="full_name"');
    expect(html).toContain('name="full_name"');
    expect(html).toContain('for="email"');
    expect(html).toContain('id="email"');
    expect(html).toContain('name="email"');
    expect(html).toContain('for="organization"');
    expect(html).toContain('id="organization"');
    expect(html).toContain('name="organization"');
    expect(html).toContain('for="contact_number"');
    expect(html).toContain('id="contact_number"');
    expect(html).toContain('name="contact_number"');
    expect(html).not.toContain('style="');
    expect(html).not.toMatch(/<input[^>]*disabled/);
    expect(html).not.toMatch(/<button[^>]*type="submit"[^>]*disabled/);
    expect(html).not.toContain('aria-describedby="public-registration-error"');

    // Strict anonymous shell isolation
    expect(html).not.toContain('Sign in');
    expect(html).not.toContain('Sign Out');
    expect(html).not.toContain('organizer@example.com');
    expect(html).not.toContain('/events');
  });

  it('computes isRegistrationLocked truth table and ticketDeliveryLabel mappings (FR-6)', () => {
    expect(isRegistrationLocked('open', 49, 50)).toBe(false);
    expect(isRegistrationLocked('open', 50, 50)).toBe(true);
    expect(isRegistrationLocked('open', 51, 50)).toBe(true);
    expect(isRegistrationLocked('closed', 0, 50)).toBe(true);

    expect(ticketDeliveryLabel('pending')).toBe('Ticket email pending');
    expect(ticketDeliveryLabel('sent')).toBe('Ticket email sent');
    expect(ticketDeliveryLabel('failed')).toBe('Ticket email failed');
    expect(ticketDeliveryLabel('skipped')).toBe('Ticket email delivery skipped');
  });

  it('renders closed notice and disables all 4 inputs plus submit button when event status is closed', () => {
    const closedEvent: PublicEventDetail = {
      ...sampleOpenEvent,
      status: 'closed',
      registered_count: 1,
    };

    const html = renderToString(
      <MemoryRouter initialEntries={['/e/k7f2q9ab']}>
        <PublicEventView
          loading={false}
          event={closedEvent}
          error={null}
          receipt={null}
          formData={emptyForm}
          submitting={false}
          onFieldChange={() => {}}
          onSubmit={(e) => e.preventDefault()}
        />
      </MemoryRouter>
    );

    expect(html).toContain('closed');
    expect(html).toContain('Registration for this event is closed.');
    expect(html.match(/<input[^>]*disabled/g)).toHaveLength(4);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  });

  it('renders full capacity notice and disables all 4 inputs plus submit button when event is open and at capacity', () => {
    const fullEvent: PublicEventDetail = {
      ...sampleOpenEvent,
      status: 'open',
      registered_count: 3,
      capacity: 3,
    };

    const html = renderToString(
      <MemoryRouter initialEntries={['/e/k7f2q9ab']}>
        <PublicEventView
          loading={false}
          event={fullEvent}
          error={null}
          receipt={null}
          formData={emptyForm}
          submitting={false}
          onFieldChange={() => {}}
          onSubmit={(e) => e.preventDefault()}
        />
      </MemoryRouter>
    );

    expect(html).toContain('3 / 3 registered');
    expect(html).toContain('This event has reached maximum capacity.');
    expect(html.match(/<input[^>]*disabled/g)).toHaveLength(4);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  });

  it('renders notFound state clearly without registration form', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/e/missing-slug']}>
        <PublicEventView
          loading={false}
          event={null}
          error="Event not found"
          notFound={true}
          receipt={null}
          formData={emptyForm}
          submitting={false}
          onFieldChange={() => {}}
          onSubmit={(e) => e.preventDefault()}
        />
      </MemoryRouter>
    );

    expect(html).toContain('Event not found');
    expect(html).not.toContain('name="full_name"');
  });

  it('renders error banner alert when submission error is present', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/e/k7f2q9ab']}>
        <PublicEventView
          loading={false}
          event={sampleOpenEvent}
          error="This email is already registered for this event."
          receipt={null}
          formData={emptyForm}
          submitting={false}
          onFieldChange={() => {}}
          onSubmit={(e) => e.preventDefault()}
        />
      </MemoryRouter>
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain('id="public-registration-error"');
    expect(html.match(/aria-describedby="public-registration-error"/g)).toHaveLength(4);
    expect(html).toContain('This email is already registered for this event.');
  });

  it('renders confirmation receipt state with attendee name, normalized email, event title, non-visible delivery aria-label, and zero qr_token exposure', () => {
    const receipt: RegistrationReceiptItem = {
      id: 42,
      full_name: 'Ada Lovelace',
      email: 'ada@example.com',
      event_title: 'Distributed AI Systems Seminar',
      registered_at: '2026-11-27T10:15:00',
      email_status: 'sent',
    };

    const html = renderToString(
      <MemoryRouter initialEntries={['/e/k7f2q9ab']}>
        <PublicEventView
          loading={false}
          event={sampleOpenEvent}
          error={null}
          receipt={receipt}
          formData={emptyForm}
          submitting={false}
          onFieldChange={() => {}}
          onSubmit={(e) => e.preventDefault()}
        />
      </MemoryRouter>
    );

    expect(html).toContain('Registration Confirmed');
    expect(html).toContain('Ada Lovelace');
    expect(html).toContain('ada@example.com');
    expect(html).toContain('Distributed AI Systems Seminar');
    expect(html).toContain('aria-label="Ticket email sent"');
    expect(html).not.toContain('>Ticket email sent<');
    expect(html).not.toContain('qr_token');
    expect(html).not.toContain('name="full_name"');
  });

  describe('loadPublicEvent', () => {
    it('loads public event by slug and clears loading state', async () => {
      const getEventFn = vi.fn().mockResolvedValue(sampleOpenEvent);
      const setEvent = vi.fn();
      const setError = vi.fn();
      const setLoading = vi.fn();

      await loadPublicEvent({
        slug: 'k7f2q9ab',
        getEventFn,
        setEvent,
        setError,
        setLoading,
      });

      expect(getEventFn).toHaveBeenCalledWith('k7f2q9ab');
      expect(setEvent).toHaveBeenCalledWith(sampleOpenEvent);
      expect(setError).toHaveBeenCalledWith(null);
      expect(setLoading).toHaveBeenLastCalledWith(false);
    });

    it('maps 404 or event_not_found ApiError to Event not found state', async () => {
      const getEventFn = vi
        .fn()
        .mockRejectedValue(new ApiError(404, 'event_not_found', 'Not found'));
      const setEvent = vi.fn();
      const setError = vi.fn();
      const setLoading = vi.fn();

      await loadPublicEvent({
        slug: 'unknown',
        getEventFn,
        setEvent,
        setError,
        setLoading,
      });

      expect(setEvent).toHaveBeenCalledWith(null);
      expect(setError).toHaveBeenCalledWith('Event not found');
      expect(setLoading).toHaveBeenLastCalledWith(false);
    });

    it('handles missing slug as Event not found without calling API', async () => {
      const getEventFn = vi.fn();
      const setEvent = vi.fn();
      const setError = vi.fn();
      const setLoading = vi.fn();

      await loadPublicEvent({
        slug: undefined,
        getEventFn,
        setEvent,
        setError,
        setLoading,
      });

      expect(getEventFn).not.toHaveBeenCalled();
      expect(setEvent).toHaveBeenCalledWith(null);
      expect(setError).toHaveBeenCalledWith('Event not found');
      expect(setLoading).toHaveBeenLastCalledWith(false);
    });
  });

  describe('handlePublicRegistrationSubmit', () => {
    it('validates trimmed full_name, email, and contact_number before calling API', async () => {
      const registerFn = vi.fn();
      const setReceipt = vi.fn();
      const setError = vi.fn();

      await handlePublicRegistrationSubmit({
        slug: 'k7f2q9ab',
        formData: { full_name: '   ', email: 'ada@example.com', contact_number: '12345' },
        registerFn,
        setReceipt,
        setError,
      });
      expect(registerFn).not.toHaveBeenCalled();
      expect(setError).toHaveBeenLastCalledWith('Full name is required.');

      await handlePublicRegistrationSubmit({
        slug: 'k7f2q9ab',
        formData: { full_name: 'Ada Lovelace', email: 'invalid-email', contact_number: '12345' },
        registerFn,
        setReceipt,
        setError,
      });
      expect(registerFn).not.toHaveBeenCalled();
      expect(setError).toHaveBeenLastCalledWith('A valid email address is required.');

      await handlePublicRegistrationSubmit({
        slug: 'k7f2q9ab',
        formData: { full_name: 'Ada Lovelace', email: 'ada@example.com', contact_number: '  ' },
        registerFn,
        setReceipt,
        setError,
      });
      expect(registerFn).not.toHaveBeenCalled();
      expect(setError).toHaveBeenLastCalledWith('Contact number is required.');
    });

    it('submits trimmed payload with null organization when empty and sets receipt on 201', async () => {
      const mockReceipt: RegistrationReceiptItem = {
        id: 88,
        full_name: 'Ada Lovelace',
        email: 'ada@example.com',
        event_title: 'Distributed AI Systems Seminar',
        registered_at: '2026-11-27T10:20:00',
        email_status: 'sent',
      };
      const registerFn = vi.fn().mockResolvedValue(mockReceipt);
      const setReceipt = vi.fn();
      const setError = vi.fn();

      await handlePublicRegistrationSubmit({
        slug: 'k7f2q9ab',
        formData: {
          full_name: '  Ada Lovelace  ',
          email: '  Ada@Example.com  ',
          organization: '   ',
          contact_number: '  +1-555-0100  ',
        },
        registerFn,
        setReceipt,
        setError,
      });

      expect(registerFn).toHaveBeenCalledWith('k7f2q9ab', {
        full_name: 'Ada Lovelace',
        email: 'Ada@Example.com',
        organization: null,
        contact_number: '+1-555-0100',
      });
      expect(setReceipt).toHaveBeenCalledWith(mockReceipt);
    });

    it('maps 409 already_registered, event_closed, event_full, and 422 validation_error distinctly', async () => {
      const setReceipt = vi.fn();
      const setError = vi.fn();
      const validForm: PublicRegistrationFormState = {
        full_name: 'Ada Lovelace',
        email: 'ada@example.com',
        organization: 'Lab',
        contact_number: '+1-555-0100',
      };

      await handlePublicRegistrationSubmit({
        slug: 'k7f2q9ab',
        formData: validForm,
        registerFn: vi
          .fn()
          .mockRejectedValue(new ApiError(409, 'already_registered', 'Duplicate')),
        setReceipt,
        setError,
      });
      expect(setError).toHaveBeenLastCalledWith(
        'This email is already registered for this event.'
      );

      await handlePublicRegistrationSubmit({
        slug: 'k7f2q9ab',
        formData: validForm,
        registerFn: vi
          .fn()
          .mockRejectedValue(new ApiError(409, 'event_closed', 'Closed')),
        setReceipt,
        setError,
      });
      expect(setError).toHaveBeenLastCalledWith(
        'Registration is closed because this event is closed.'
      );

      await handlePublicRegistrationSubmit({
        slug: 'k7f2q9ab',
        formData: validForm,
        registerFn: vi
          .fn()
          .mockRejectedValue(new ApiError(409, 'event_full', 'Full')),
        setReceipt,
        setError,
      });
      expect(setError).toHaveBeenLastCalledWith(
        'This event is full and has reached maximum capacity.'
      );

      await handlePublicRegistrationSubmit({
        slug: 'k7f2q9ab',
        formData: validForm,
        registerFn: vi.fn().mockRejectedValue(
          new ApiError(422, 'validation_error', 'Request validation failed', [
            { field: 'email', message: 'Invalid email address' },
          ])
        ),
        setReceipt,
        setError,
      });
      expect(setError).toHaveBeenLastCalledWith(
        'Request validation failed: Invalid email address'
      );
      expect(setReceipt).not.toHaveBeenCalled();
    });
  });
});
