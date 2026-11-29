import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import CheckInPage, {
  loadCheckInEvent,
  handleCheckInAction,
  humanizeCheckInResult,
  CHECK_IN_ERROR_MESSAGES,
} from './CheckInPage';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';
import { ApiError } from '../api/client';
import type { EventDetail, CheckInResult } from '../api/events';

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: { uid: 'u1', email: 'organizer@example.com' },
    token: 'token-xyz',
    loading: false,
    loginWithGoogle: async () => {},
    logout: async () => {},
    ...overrides,
  };
}

describe('CheckInPage rendering and seams (FR-7)', () => {
  const mockEvent: EventDetail = {
    id: 12,
    slug: 'k7f2q9ab',
    title: 'Advanced AI Seminar',
    description: 'Seminar description',
    location: 'Auditorium A',
    starts_at: '2026-11-28T10:00:00',
    ends_at: '2026-11-28T12:00:00',
    capacity: 100,
    status: 'open',
    registered_count: 25,
    created_at: '2026-11-20T08:00:00',
    updated_at: '2026-11-20T08:00:00',
  };

  const mockSuccessResult: CheckInResult = {
    result: 'checked_in',
    checked_in_at: '2026-11-28T10:20:00',
    attendee: {
      full_name: 'Jane Doe',
      email: 'jane@example.com',
      checked_in_at: '2026-11-28T10:20:00',
    },
  };

  it('renders CheckInPage with event title, token input, and no qr_token', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events/12/check-in'] },
          React.createElement(
            Routes,
            null,
            React.createElement(Route, {
              path: '/events/:eventId/check-in',
              element: React.createElement(CheckInPage, {
                initialEvent: mockEvent,
                initialResult: mockSuccessResult,
              }),
            })
          )
        )
      )
    );

    expect(html).toContain('Check-in: Advanced AI Seminar');
    expect(html).toContain('Ticket Token (Scan or Type)');
    expect(html).toContain('Check In Attendee');
    expect(html).toContain('Check-in Confirmed');
    expect(html).toContain('Checked in');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('badge--checked-in');
    expect(html).toContain('Jane Doe');
    expect(html).toContain('jane@example.com');
    expect(html).toContain('2026-11-28 10:20');
    expect(html).not.toMatch(/\bautofocus\b/i);
    expect(html).not.toContain('aria-describedby="checkin-error"');
    expect(html).not.toContain('3f2b8c1e');
    expect(html).not.toContain('qr_token');
    expect(html).toContain('href="/events"');
  });

  it('renders already_checked_in badge when result is already_checked_in', () => {
    const repeatResult: CheckInResult = {
      ...mockSuccessResult,
      result: 'already_checked_in',
    };

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events/12/check-in'] },
          React.createElement(
            Routes,
            null,
            React.createElement(Route, {
              path: '/events/:eventId/check-in',
              element: React.createElement(CheckInPage, {
                initialEvent: mockEvent,
                initialResult: repeatResult,
              }),
            })
          )
        )
      )
    );

    expect(html).toContain('Already Checked In');
    expect(html).toContain('Already checked in');
    expect(html).toContain('badge--already-checked-in');
  });

  it('humanizeCheckInResult maps enum values to accessible badge labels (FR-5)', () => {
    expect(humanizeCheckInResult('checked_in')).toBe('Checked in');
    expect(humanizeCheckInResult('already_checked_in')).toBe('Already checked in');
  });

  it('links #qr-token-input to #checkin-error via aria-describedby when checkInError renders (FR-9)', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events/12/check-in'] },
          React.createElement(
            Routes,
            null,
            React.createElement(Route, {
              path: '/events/:eventId/check-in',
              element: React.createElement(CheckInPage, {
                initialEvent: mockEvent,
                initialError: 'Invalid QR token',
              }),
            })
          )
        )
      )
    );

    expect(html).toContain('id="checkin-error"');
    expect(html).toContain('aria-describedby="checkin-error"');
    expect(html).toContain('Invalid QR token');
    expect(html).not.toContain('style="');
  });

  describe('loadCheckInEvent seam', () => {
    it('redirects to /login if token is null', async () => {
      const logout = vi.fn().mockResolvedValue(undefined);
      const navigate = vi.fn();
      const setEvent = vi.fn();
      const setError = vi.fn();
      const setLoading = vi.fn();

      await loadCheckInEvent({
        token: null,
        eventId: 12,
        setEvent,
        setError,
        setLoading,
        logout,
        navigate,
      });

      expect(logout).toHaveBeenCalled();
      expect(navigate).toHaveBeenCalledWith('/login', { replace: true });
    });

    it('sets Event not found when event fetch returns 404', async () => {
      const getEventFn = vi.fn().mockRejectedValue(new ApiError(404, 'event_not_found', 'Event not found'));
      const setEvent = vi.fn();
      const setError = vi.fn();
      const setLoading = vi.fn();
      const logout = vi.fn();
      const navigate = vi.fn();

      await loadCheckInEvent({
        token: 'token-xyz',
        eventId: 12,
        getEventFn,
        setEvent,
        setError,
        setLoading,
        logout,
        navigate,
      });

      expect(setError).toHaveBeenCalledWith('Event not found');
      expect(setEvent).toHaveBeenCalledWith(null);
    });

    it('redirects to /login when getEvent returns 401', async () => {
      const getEventFn = vi.fn().mockRejectedValue(new ApiError(401, 'invalid_token', 'Unauthorized'));
      const logout = vi.fn().mockResolvedValue(undefined);
      const navigate = vi.fn();
      const setEvent = vi.fn();
      const setError = vi.fn();
      const setLoading = vi.fn();

      await loadCheckInEvent({
        token: 'expired-token',
        eventId: 12,
        getEventFn,
        setEvent,
        setError,
        setLoading,
        logout,
        navigate,
      });

      expect(logout).toHaveBeenCalled();
      expect(navigate).toHaveBeenCalledWith('/login', { replace: true });
    });
  });

  describe('handleCheckInAction seam', () => {
    it('clears prior result synchronously before validation or in-flight API work (FR-5, US-4)', async () => {
      const order: string[] = [];
      let resolveApi!: (val: CheckInResult) => void;
      const checkInFn = vi.fn().mockImplementation(() => {
        order.push('checkInFn');
        return new Promise<CheckInResult>((resolve) => {
          resolveApi = resolve;
        });
      });
      const setResultState = vi.fn().mockImplementation((val: CheckInResult | null) => {
        order.push(val === null ? 'clearResult' : 'setResult');
      });
      const setErrorState = vi.fn().mockImplementation((val: string | null) => {
        order.push(val === null ? 'clearError' : `error:${val}`);
      });

      const pending = handleCheckInAction({
        token: 'token-xyz',
        eventId: 12,
        qrToken: '3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b',
        checkInFn,
        setResultState,
        setErrorState,
      });

      // Immediately while request is still in flight, prior result was cleared FIRST
      expect(setResultState).toHaveBeenCalledTimes(1);
      expect(setResultState).toHaveBeenNthCalledWith(1, null);
      expect(order[0]).toBe('clearResult');

      resolveApi(mockSuccessResult);
      await pending;
      expect(order).toEqual(['clearResult', 'clearError', 'checkInFn', 'setResult']);
    });

    it('sets error and clears stale result when token is missing', async () => {
      const setResultState = vi.fn();
      const setErrorState = vi.fn();

      await handleCheckInAction({
        token: null,
        eventId: 12,
        qrToken: '3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b',
        setResultState,
        setErrorState,
      });

      expect(setResultState).toHaveBeenCalledWith(null);
      expect(setErrorState).toHaveBeenCalledWith('Authentication required. Please sign in again.');
    });

    it('sets Invalid QR token and clears stale result when input is blank', async () => {
      const setResultState = vi.fn();
      const setErrorState = vi.fn();

      await handleCheckInAction({
        token: 'token-xyz',
        eventId: 12,
        qrToken: '   ',
        setResultState,
        setErrorState,
      });

      expect(setResultState).toHaveBeenCalledWith(null);
      expect(setErrorState).toHaveBeenCalledWith('Invalid QR token');
    });

    it('trims token, calls checkInFn, sets result, and clears input', async () => {
      const checkInFn = vi.fn().mockResolvedValue(mockSuccessResult);
      const setResultState = vi.fn();
      const setErrorState = vi.fn();
      const clearInputState = vi.fn();

      await handleCheckInAction({
        token: 'token-xyz',
        eventId: 12,
        qrToken: '  3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b  ',
        checkInFn,
        setResultState,
        setErrorState,
        clearInputState,
      });

      expect(checkInFn).toHaveBeenCalledWith(
        'token-xyz',
        12,
        '3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b'
      );
      expect(setResultState).toHaveBeenCalledWith(mockSuccessResult);
      expect(clearInputState).toHaveBeenCalled();
      expect(setErrorState).toHaveBeenCalledWith(null);
    });

    it('maps wrong_event error code to human readable text', async () => {
      const checkInFn = vi.fn().mockRejectedValue(new ApiError(409, 'wrong_event', 'Wrong event'));
      const setResultState = vi.fn();
      const setErrorState = vi.fn();

      await handleCheckInAction({
        token: 'token-xyz',
        eventId: 12,
        qrToken: '3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b',
        checkInFn,
        setResultState,
        setErrorState,
      });

      expect(setErrorState).toHaveBeenCalledWith(CHECK_IN_ERROR_MESSAGES.wrong_event);
      expect(CHECK_IN_ERROR_MESSAGES.wrong_event).toBe('This ticket belongs to a different event');
    });

    it('maps not_found error code to Ticket not found', async () => {
      const checkInFn = vi.fn().mockRejectedValue(new ApiError(404, 'not_found', 'Not found'));
      const setResultState = vi.fn();
      const setErrorState = vi.fn();

      await handleCheckInAction({
        token: 'token-xyz',
        eventId: 12,
        qrToken: '99999999-9999-4999-8999-999999999999',
        checkInFn,
        setResultState,
        setErrorState,
      });

      expect(setErrorState).toHaveBeenCalledWith(CHECK_IN_ERROR_MESSAGES.not_found);
      expect(CHECK_IN_ERROR_MESSAGES.not_found).toBe('Ticket not found');
    });

    it('maps validation_error error code to Invalid QR token', async () => {
      const checkInFn = vi.fn().mockRejectedValue(new ApiError(422, 'validation_error', 'Validation failed'));
      const setResultState = vi.fn();
      const setErrorState = vi.fn();

      await handleCheckInAction({
        token: 'token-xyz',
        eventId: 12,
        qrToken: 'invalid',
        checkInFn,
        setResultState,
        setErrorState,
      });

      expect(setErrorState).toHaveBeenCalledWith(CHECK_IN_ERROR_MESSAGES.validation_error);
      expect(CHECK_IN_ERROR_MESSAGES.validation_error).toBe('Invalid QR token');
    });
  });
});
