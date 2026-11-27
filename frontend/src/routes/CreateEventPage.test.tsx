import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import CreateEventPage, { handleCreateEventSubmit } from './CreateEventPage';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';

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

describe('CreateEventPage (FR-8)', () => {
  it('renders form inputs inside AppShell with title, location, schedule, and capacity fields', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events/new'] },
          React.createElement(CreateEventPage)
        )
      )
    );

    expect(html).toContain('Create Seminar Event');
    expect(html).toContain('name="title"');
    expect(html).toContain('name="location"');
    expect(html).toContain('name="starts_at"');
    expect(html).toContain('name="ends_at"');
    expect(html).toContain('name="capacity"');
    expect(html).toContain('Create Event');
  });

  it('handleCreateEventSubmit validates inputs and calls createEvent seam', async () => {
    const createEventFn = vi.fn().mockResolvedValue({ id: 1, slug: 'newslug1' });
    const navigate = vi.fn();
    const setError = vi.fn();

    await handleCreateEventSubmit({
      token: 'test-token',
      formData: {
        title: 'Quantum Computing Talk',
        description: 'Introduction to QC',
        location: 'Room 404',
        starts_at: '2026-12-05T09:00',
        ends_at: '2026-12-05T12:00',
        capacity: 100,
      },
      createEventFn,
      navigate,
      setError,
    });

    expect(createEventFn).toHaveBeenCalledWith('test-token', {
      title: 'Quantum Computing Talk',
      description: 'Introduction to QC',
      location: 'Room 404',
      starts_at: '2026-12-05T09:00:00',
      ends_at: '2026-12-05T12:00:00',
      capacity: 100,
    });
    expect(navigate).toHaveBeenCalledWith('/events');
  });

  it('handleCreateEventSubmit catches validation errors and sets error message', async () => {
    const createEventFn = vi.fn();
    const navigate = vi.fn();
    const setError = vi.fn();

    // Invalid: ends_at <= starts_at
    await handleCreateEventSubmit({
      token: 'test-token',
      formData: {
        title: 'QC Talk',
        location: 'Room 404',
        starts_at: '2026-12-05T12:00',
        ends_at: '2026-12-05T09:00',
        capacity: 100,
      },
      createEventFn,
      navigate,
      setError,
    });

    expect(createEventFn).not.toHaveBeenCalled();
    expect(setError).toHaveBeenCalledWith('End time must be after start time.');
  });
});
