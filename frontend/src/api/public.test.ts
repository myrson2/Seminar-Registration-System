import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ApiError } from './client';
import {
  getPublicEvent,
  registerAttendee,
  type PublicEventDetail,
  type CreateRegistrationInput,
  type RegistrationReceiptItem,
} from './public';

describe('Frontend Public Registration API Client (FR-7)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe('getPublicEvent', () => {
    it('sends anonymous GET /api/public/events/{slug} with no Authorization header and returns typed PublicEventDetail', async () => {
      const mockEvent: PublicEventDetail = {
        slug: 'k7f2q9ab',
        title: 'AI Systems Seminar',
        description: 'Deep dive into distributed inference',
        location: 'Auditorium B',
        starts_at: '2026-12-10T09:00:00Z',
        ends_at: '2026-12-10T12:00:00Z',
        capacity: 100,
        status: 'open',
        registered_count: 42,
      };

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockEvent,
      });

      const result = await getPublicEvent('k7f2q9ab');
      expect(result).toEqual(mockEvent);

      const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
      expect(String(callArgs[0])).toContain('/api/public/events/k7f2q9ab');
      expect(callArgs[1]?.method ?? 'GET').toBe('GET');

      const headers = callArgs[1]?.headers as Headers;
      expect(headers.get('Authorization')).toBeNull();
    });

    it('URL-encodes the event slug in GET /api/public/events/{slug}', async () => {
      const mockEvent: PublicEventDetail = {
        slug: 'slug/with space',
        title: 'Encoded Slug Event',
        description: null,
        location: 'Room 101',
        starts_at: '2026-12-10T09:00:00Z',
        ends_at: '2026-12-10T12:00:00Z',
        capacity: 25,
        status: 'closed',
        registered_count: 25,
      };

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockEvent,
      });

      await getPublicEvent('slug/with space');

      const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
      expect(String(callArgs[0])).toContain('/api/public/events/slug%2Fwith%20space');
    });

    it('propagates ApiError on 404 event_not_found', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({
          code: 'event_not_found',
          message: 'Event not found',
        }),
      });

      await expect(getPublicEvent('k7f2q9ab')).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof ApiError &&
          err.status === 404 &&
          err.code === 'event_not_found' &&
          err.message === 'Event not found'
      );
    });
  });

  describe('registerAttendee', () => {
    const samplePayload: CreateRegistrationInput = {
      full_name: 'Ada Lovelace',
      email: 'ada@example.com',
      organization: 'Analytical Engine Lab',
      contact_number: '+1-555-0100',
    };

    it('sends anonymous POST /api/public/events/{slug}/registrations with JSON body, Content-Type application/json, and no Authorization header', async () => {
      const mockReceipt: RegistrationReceiptItem = {
        id: 77,
        full_name: 'Ada Lovelace',
        email: 'ada@example.com',
        event_title: 'AI Systems Seminar',
        registered_at: '2026-11-27T10:00:00Z',
        email_status: 'sent',
      };

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => mockReceipt,
      });

      const result = await registerAttendee('k7f2q9ab', samplePayload);
      expect(result).toEqual(mockReceipt);

      const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
      expect(String(callArgs[0])).toContain('/api/public/events/k7f2q9ab/registrations');
      expect(callArgs[1]?.method).toBe('POST');
      expect(callArgs[1]?.body).toBe(JSON.stringify(samplePayload));

      const headers = callArgs[1]?.headers as Headers;
      expect(headers.get('Content-Type')).toBe('application/json');
      expect(headers.get('Authorization')).toBeNull();
    });

    it('propagates ApiError with status 409 and code already_registered', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({
          code: 'already_registered',
          message: 'Attendee is already registered for this event',
        }),
      });

      await expect(registerAttendee('k7f2q9ab', samplePayload)).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof ApiError &&
          err.status === 409 &&
          err.code === 'already_registered'
      );
    });

    it('propagates ApiError with status 409 and code event_closed', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({
          code: 'event_closed',
          message: 'Registration for this event is closed',
        }),
      });

      await expect(registerAttendee('k7f2q9ab', samplePayload)).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof ApiError &&
          err.status === 409 &&
          err.code === 'event_closed'
      );
    });

    it('propagates ApiError with status 409 and code event_full', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({
          code: 'event_full',
          message: 'Event has reached maximum capacity',
        }),
      });

      await expect(registerAttendee('k7f2q9ab', samplePayload)).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof ApiError &&
          err.status === 409 &&
          err.code === 'event_full'
      );
    });

    it('propagates ApiError with status 422 and code validation_error including field details', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({
          code: 'validation_error',
          message: 'Request validation failed',
          details: [{ field: 'email', message: 'Invalid email address' }],
        }),
      });

      await expect(registerAttendee('k7f2q9ab', samplePayload)).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof ApiError &&
          err.status === 422 &&
          err.code === 'validation_error' &&
          Array.isArray(err.details) &&
          err.details[0]?.field === 'email'
      );
    });
  });
});
