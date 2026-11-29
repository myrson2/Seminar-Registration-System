import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import EventAttendeesPage, {
  handleResendTicketAction,
  isResendPending,
  humanizeEmailStatus,
} from './EventAttendeesPage';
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

  it('isolates pending resend per attendee ID, renders .badge--skipped, and exposes humanized email status non-visibly only (FR-8, US-5, US-6)', async () => {
    expect(isResendPending(101, 101)).toBe(true);
    expect(isResendPending(102, 101)).toBe(false);
    expect(isResendPending(null, 101)).toBe(false);

    expect(humanizeEmailStatus('pending')).toBe('Ticket email pending');
    expect(humanizeEmailStatus('sent')).toBe('Ticket email sent');
    expect(humanizeEmailStatus('failed')).toBe('Ticket email failed');
    expect(humanizeEmailStatus('skipped')).toBe('Ticket email delivery skipped');

    const twoAttendees: AttendeeItem[] = [
      ...mockAttendees,
      {
        id: 102,
        full_name: 'Alan Turing',
        email: 'alan@example.com',
        organization: null,
        contact_number: '987654321',
        qr_token: 'qr-102',
        email_status: 'skipped',
        registered_at: '2026-11-27T09:30:00',
        checked_in_at: null,
      },
    ];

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
                initialAttendees: twoAttendees,
                initialPendingAttendeeId: 101,
              }),
            })
          )
        )
      )
    );

    expect(html).toContain('badge--skipped');
    expect(html).toContain('aria-label="Ticket email delivery skipped"');
    expect(html).toContain('title="Ticket email delivery skipped"');
    expect(html).toContain('>skipped<');
    expect(html).not.toContain('>Ticket email delivery skipped<');

    expect(html.match(/aria-busy="true"/g)).toHaveLength(1);
    const resendButtons = html.match(/<button[^>]*>Resend Ticket<\/button>/g) ?? [];
    expect(resendButtons).toHaveLength(2);
    expect(resendButtons[0]).toContain('disabled');
    expect(resendButtons[0]).toContain('aria-busy="true"');
    expect(resendButtons[1]).not.toContain('disabled');

    const pendingCalls: Array<number | null> = [];
    const failingResend = vi.fn().mockRejectedValue(new Error('Gateway timeout'));
    await handleResendTicketAction({
      token: 'test-token',
      eventId: 5,
      attendeeId: 101,
      resendFn: failingResend,
      setAttendeesState: vi.fn(),
      setErrorState: vi.fn(),
      setMessageState: vi.fn(),
      setPendingAttendeeId: (id) => pendingCalls.push(id),
    });

    expect(pendingCalls).toEqual([101, null]);
  });
});
