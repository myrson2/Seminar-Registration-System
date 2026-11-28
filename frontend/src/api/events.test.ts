import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createEvent,
  listEvents,
  getEvent,
  updateEvent,
  setEventStatus,
  listAttendees,
  resendTicket,
  checkInAttendee,
  type CreateEventInput,
  type UpdateEventInput,
} from './events';

describe('Frontend Events API Client (FR-8)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('createEvent sends POST /api/events with Bearer token and JSON body', async () => {
    const mockCreated = {
      id: 1,
      slug: 'slug1234',
      title: 'New Seminar',
      location: 'Hall A',
      starts_at: '2026-12-05T09:00:00',
      ends_at: '2026-12-05T12:00:00',
      capacity: 50,
      status: 'open',
      registered_count: 0,
      created_at: '2026-11-27T09:00:00',
      updated_at: '2026-11-27T09:00:00',
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => mockCreated,
    });

    const payload: CreateEventInput = {
      title: 'New Seminar',
      location: 'Hall A',
      starts_at: '2026-12-05T09:00:00',
      ends_at: '2026-12-05T12:00:00',
      capacity: 50,
    };

    const result = await createEvent('token-xyz', payload);
    expect(result).toEqual(mockCreated);

    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(String(callArgs[0])).toContain('/api/events');
    expect(callArgs[1]?.method).toBe('POST');
    const headers = callArgs[1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer token-xyz');
    expect(callArgs[1]?.body).toBe(JSON.stringify(payload));
  });

  it('listEvents sends GET /api/events with Bearer token', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [{ id: 1, title: 'Event 1' }],
    });

    const result = await listEvents('token-xyz');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it('getEvent sends GET /api/events/{id}', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 5, title: 'Event 5' }),
    });

    const result = await getEvent('token-xyz', 5);
    expect(result.id).toBe(5);
    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(String(callArgs[0])).toContain('/api/events/5');
  });

  it('updateEvent sends PATCH /api/events/{id}', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 5, capacity: 40 }),
    });

    const patch: UpdateEventInput = { capacity: 40 };
    const result = await updateEvent('token-xyz', 5, patch);
    expect(result.capacity).toBe(40);
    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(callArgs[1]?.method).toBe('PATCH');
    expect(callArgs[1]?.body).toBe(JSON.stringify(patch));
  });

  it('setEventStatus sends POST /api/events/{id}/open or /close', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 5, status: 'closed' }),
    });

    const result = await setEventStatus('token-xyz', 5, 'closed');
    expect(result.status).toBe('closed');
    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(String(callArgs[0])).toContain('/api/events/5/close');
    expect(callArgs[1]?.method).toBe('POST');
  });

  it('listAttendees sends GET /api/events/{id}/registrations', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [{ id: 10, full_name: 'Jane' }],
    });

    const result = await listAttendees('token-xyz', 5);
    expect(result).toHaveLength(1);
    expect(result[0].full_name).toBe('Jane');
    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(String(callArgs[0])).toContain('/api/events/5/registrations');
  });

  it('resendTicket sends POST /api/events/{id}/registrations/{rid}/resend', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ registration_id: 10, email_status: 'skipped' }),
    });

    const result = await resendTicket('token-xyz', 5, 10);
    expect(result).toEqual({ registration_id: 10, email_status: 'skipped' });
    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(String(callArgs[0])).toContain('/api/events/5/registrations/10/resend');
    expect(callArgs[1]?.method).toBe('POST');
  });

  it('checkInAttendee sends POST /api/events/{id}/check-in with Bearer token and {token} body', async () => {
    const mockResult = {
      result: 'checked_in',
      checked_in_at: '2026-11-28T10:20:00',
      attendee: {
        full_name: 'Jane Doe',
        email: 'jane@example.com',
        checked_in_at: '2026-11-28T10:20:00',
      },
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResult,
    });

    const qrToken = '3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b';
    const result = await checkInAttendee('token-xyz', 5, qrToken);
    expect(result).toEqual(mockResult);

    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(String(callArgs[0])).toContain('/api/events/5/check-in');
    expect(callArgs[1]?.method).toBe('POST');
    const headers = callArgs[1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer token-xyz');
    expect(callArgs[1]?.body).toBe(JSON.stringify({ token: qrToken }));
  });
});
