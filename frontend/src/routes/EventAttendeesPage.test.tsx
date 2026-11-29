import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import EventAttendeesPage, { handleResendTicketAction } from './EventAttendeesPage';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';
import type { AttendeeItem } from '../api/events';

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

describe('EventAttendeesPage (FR-10)', () => {
  const mockAttendees: AttendeeItem[] = [
    {
      id: 101,
      full_name: 'Jane Doe',
      email: 'jane@example.com',
      organization: 'Example Org',
      contact_number: '123456789',
      qr_token: 'qr-101',
      email_status: 'sent',
      registered_at: '2026-11-27T09:00:00',
      checked_in_at: null,
    },
  ];

  it('renders attendee list with name, email, status, and Resend button', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events/5/attendees'] },
          React.createElement(
            Routes,
            null,
            React.createElement(Route, {
              path: '/events/:eventId/attendees',
              element: React.createElement(EventAttendeesPage, {
                initialAttendees: mockAttendees,
              }),
            })
          )
        )
      )
    );

    expect(html).toContain('Event Attendees');
    expect(html).toContain('Attendee roster');
    expect(html).toContain('scope="col"');
    expect(html).toContain('Jane Doe');
    expect(html).toContain('jane@example.com');
    expect(html).toContain('sent');
    expect(html).toContain('Resend Ticket');
    expect(html).toContain('href="/events"');
  });

  it('handleResendTicketAction calls resendTicket and updates state', async () => {
    const resendFn = vi.fn().mockResolvedValue({ email_status: 'skipped' });
    const setAttendeesState = vi.fn();
    const setErrorState = vi.fn();
    const setMessageState = vi.fn();

    await handleResendTicketAction({
      token: 'test-token',
      eventId: 5,
      attendeeId: 101,
      resendFn,
      setAttendeesState,
      setErrorState,
      setMessageState,
    });

    expect(resendFn).toHaveBeenCalledWith('test-token', 5, 101);
    expect(setMessageState).toHaveBeenCalledWith('Ticket status updated to skipped.');
    expect(setErrorState).not.toHaveBeenCalled();
  });
});
