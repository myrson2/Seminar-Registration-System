import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import * as fs from 'node:fs';
import * as path from 'node:path';
import DashboardPage, {
  fetchOrganizerEvents,
  loadDashboardEvents,
  isStatusTogglePending,
  toggleEventStatusAction,
  type OrganizerEvent,
} from './DashboardPage';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: { uid: 'u1', email: 'organizer@example.com' },
    token: 'organizer-token-1',
    loading: false,
    loginWithGoogle: async () => {},
    logout: async () => {},
    ...overrides,
  };
}

interface FixtureRow {
  ownerEmail: string;
  event: OrganizerEvent;
}

const TWO_OWNER_FIXTURE: FixtureRow[] = [
  {
    ownerEmail: 'organizer@example.com',
    event: {
      id: 1,
      slug: 'k7f2q9ab',
      title: 'Research Seminar',
      starts_at: '2026-12-05T14:00:00',
      status: 'open',
      registered_count: 42,
      capacity: 100,
    },
  },
  {
    ownerEmail: 'organizer@example.com',
    event: {
      id: 2,
      slug: 'm9x4p1cd',
      title: 'Graduate Colloquium',
      starts_at: '2026-12-12T10:00:00',
      status: 'closed',
      registered_count: 50,
      capacity: 50,
    },
  },
  {
    ownerEmail: 'other@example.com',
    event: {
      id: 3,
      slug: 'z8q1w2ef',
      title: 'Other Organizer Secret Workshop',
      starts_at: '2026-12-15T09:00:00',
      status: 'open',
      registered_count: 10,
      capacity: 30,
    },
  },
];

describe('DashboardPage empty state (FR-4, US-3)', () => {
  it('renders centered Create Event action (/events/new) above an empty "Your events" section when organizer has no events', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(DashboardPage, { initialEvents: [] })
        )
      )
    );

    expect(html).toContain('dashboard__empty');
    expect(html).toContain('>Create Event<');
    expect(html).toContain('href="/events/new"');
    expect(html).toContain('Your events');
    expect(html).not.toContain('dashboard__card');

    const createIdx = html.indexOf('Create Event');
    const sectionIdx = html.indexOf('Your events');
    expect(createIdx).toBeGreaterThan(-1);
    expect(sectionIdx).toBeGreaterThan(createIdx);

    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');
    expect(cssContent).toContain('.dashboard__empty');
  });
});

describe('DashboardPage populated state and S5 owner-scoped API (FR-5, FR-6, US-4)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('fetches GET /api/events with Bearer token and renders only current organizer rows from two-owner fixture', async () => {
    const tokenToOwner: Record<string, string> = {
      'Bearer organizer-token-1': 'organizer@example.com',
      'Bearer other-token-2': 'other@example.com',
    };

    globalThis.fetch = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const authHeader = headers.get('Authorization') ?? '';
      const owner = tokenToOwner[authHeader];
      if (!owner) {
        return {
          ok: false,
          status: 401,
          json: async () => ({ code: 'invalid_token', message: 'Unauthorized' }),
        };
      }
      const scoped = TWO_OWNER_FIXTURE.filter((r) => r.ownerEmail === owner).map((r) => r.event);
      return {
        ok: true,
        status: 200,
        json: async () => scoped,
      };
    });

    const events = await fetchOrganizerEvents('organizer-token-1');
    expect(events).toHaveLength(2);

    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    expect(String(callArgs[0])).toContain('/api/events');
    const sentHeaders = callArgs[1]?.headers as Headers;
    expect(sentHeaders.get('Authorization')).toBe('Bearer organizer-token-1');

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(DashboardPage, { initialEvents: events })
        )
      )
    );

    // Current organizer's events render with title, date, status, registered_count/capacity, share link
    expect(html).not.toContain('dashboard__empty"');
    expect(html).toContain('Research Seminar');
    expect(html).toContain('2026-12-05');
    expect(html).toContain('open');
    expect(html).toContain('42/100');
    expect(html).toContain('href="/e/k7f2q9ab"');
    expect(html).toContain('href="/events/1/attendees"');
    expect(html).toContain('href="/events/1/check-in"');
    expect(html).toContain('Check-in');
    expect(html).toContain('Close Event');

    expect(html).toContain('Graduate Colloquium');
    expect(html).toContain('2026-12-12');
    expect(html).toContain('closed');
    expect(html).toContain('50/50');
    expect(html).toContain('href="/e/m9x4p1cd"');
    expect(html).toContain('href="/events/2/attendees"');
    expect(html).toContain('href="/events/2/check-in"');
    expect(html).toContain('Open Event');

    // Other organizer's event must NEVER appear
    expect(html).not.toContain('Other Organizer Secret Workshop');
    expect(html).not.toContain('z8q1w2ef');
    expect(html).not.toContain('other@example.com');
  });

  it('logs out and redirects to /login when GET /api/events responds with 401', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ code: 'invalid_token', message: 'Expired token' }),
    });

    const logout = vi.fn().mockResolvedValue(undefined);
    const navigate = vi.fn();
    const result = await loadDashboardEvents({
      token: 'expired-token',
      logout,
      navigate,
    });

    expect(result.events).toEqual([]);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/login', { replace: true });
  });

  it('no longer treats 404 as empty events and returns error message (FR-9)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ code: 'not_found', message: 'Resource not found' }),
    });

    const logout = vi.fn().mockResolvedValue(undefined);
    const navigate = vi.fn();
    const result = await loadDashboardEvents({
      token: 'valid-token',
      logout,
      navigate,
    });

    expect(result.events).toEqual([]);
    expect(result.error).toBeTruthy();
  });

  it('isolates pending status toggle per event ID, adds share-link title, and clears pending state in finally (FR-7, US-5)', async () => {
    expect(isStatusTogglePending(1, 1)).toBe(true);
    expect(isStatusTogglePending(2, 1)).toBe(false);
    expect(isStatusTogglePending(null, 1)).toBe(false);

    const ownerEvents = TWO_OWNER_FIXTURE.filter((r) => r.ownerEmail === 'organizer@example.com').map(
      (r) => r.event
    );

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(DashboardPage, {
            initialEvents: ownerEvents,
            initialPendingEventId: 1,
          })
        )
      )
    );

    expect(html).toContain('title="Open public registration page (/e/k7f2q9ab)"');
    expect(html).toContain('>Share link (/e/k7f2q9ab)<');
    expect(html.match(/aria-busy="true"/g)).toHaveLength(1);
    expect(html).toMatch(/<button[^>]*disabled[^>]*aria-busy="true"[^>]*>Close Event<\/button>/);
    expect(html).toMatch(/<button(?![^>]*disabled)[^>]*>Open Event<\/button>/);

    let resolveToggle!: (val: unknown) => void;
    globalThis.fetch = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveToggle = resolve;
        })
    );

    const pendingCalls: Array<number | null> = [];
    const setEvents = vi.fn();
    const setError = vi.fn();
    const task = toggleEventStatusAction(
      'organizer-token-1',
      1,
      'open',
      setEvents,
      setError,
      (id) => pendingCalls.push(id)
    );

    expect(pendingCalls).toEqual([1]);

    resolveToggle({
      ok: true,
      status: 200,
      json: async () => ({ ...ownerEvents[0], status: 'closed' }),
    });
    await task;
    expect(pendingCalls).toEqual([1, null]);
  });
});
