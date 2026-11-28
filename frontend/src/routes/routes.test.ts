import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router';
import { ROUTES, CTA_TARGETS, appRoutes, PublicEventPage } from './index';
import ProtectedRoute from '../components/ProtectedRoute';
import SiteHeader from '../components/SiteHeader';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';

describe('Route configuration (T5, US-1)', () => {
  it('defines the seven expected routes including /login and check-in (WS7)', () => {
    const paths = appRoutes.map((r) => r.path);
    expect(paths).toHaveLength(7);
    expect(paths).toContain('/');
    expect(paths).toContain('/login');
    expect(paths).toContain('/events/new');
    expect(paths).toContain('/events');
    expect(paths).toContain('/events/:eventId/check-in');
    expect(paths).toContain('/e/:slug');
    expect(paths).toContain('*');
  });

  it('maps Create Event CTA to /events/new', () => {
    expect(CTA_TARGETS.CREATE_EVENT).toBe('/events/new');
    expect(ROUTES.CREATE_EVENT).toBe('/events/new');
  });

  it('maps View Events CTA to /events', () => {
    expect(CTA_TARGETS.VIEW_EVENTS).toBe('/events');
    expect(ROUTES.VIEW_EVENTS).toBe('/events');
  });

  it('ensures CTAs target valid routes and never target wildcard or login', () => {
    const paths = appRoutes.map((r) => r.path);
    expect(paths).toContain(CTA_TARGETS.CREATE_EVENT);
    expect(paths).toContain(CTA_TARGETS.VIEW_EVENTS);
    expect(CTA_TARGETS.CREATE_EVENT).not.toBe(ROUTES.NOT_FOUND);
    expect(CTA_TARGETS.VIEW_EVENTS).not.toBe(ROUTES.NOT_FOUND);
    expect(CTA_TARGETS.CREATE_EVENT).not.toBe(ROUTES.LOGIN);
  });

  it('marks placeholders distinctly from not-found', () => {
    const newEventRoute = appRoutes.find((r) => r.path === '/events/new');
    const viewEventsRoute = appRoutes.find((r) => r.path === '/events');
    const notFoundRoute = appRoutes.find((r) => r.path === '*');

    expect(newEventRoute?.title).toBe('Create Event');
    expect(viewEventsRoute?.title).toBe('View Events');
    expect(notFoundRoute?.title).toBe('Not Found');
  });

  it('marks /e/:slug (ROUTES.PUBLIC_EVENT) as a live non-placeholder route (FR-8)', () => {
    const publicEventRoute = appRoutes.find((r) => r.path === ROUTES.PUBLIC_EVENT);

    expect(publicEventRoute).toBeDefined();
    expect(publicEventRoute?.title).toBe('Public Event');
    expect(!publicEventRoute?.isPlaceholder).toBe(true);
  });

  it('renders /e/:slug unprotected without redirecting to /login when unauthenticated (FR-8)', () => {
    const authValue: AuthContextValue = {
      user: null,
      token: null,
      loading: false,
      loginWithGoogle: async () => {},
      logout: async () => {},
    };

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/e/ai-seminar'] },
          React.createElement(
            Routes,
            null,
            React.createElement(Route, {
              path: ROUTES.PUBLIC_EVENT,
              element: React.createElement(PublicEventPage),
            }),
            React.createElement(Route, {
              path: ROUTES.LOGIN,
              element: React.createElement('div', null, 'Login Redirect Target'),
            })
          )
        )
      )
    );

    expect(html).toContain('Seminar Hub');
    expect(html).not.toContain('Login Redirect Target');
    expect(html).not.toContain('Sign in');
    expect(html).not.toContain('Sign Out');
  });
});

describe('ProtectedRoute guard component (T5, US-1, FR-7)', () => {
  const createMockAuthContext = (overrides: Partial<AuthContextValue> = {}): AuthContextValue => ({
    user: null,
    token: null,
    loading: false,
    loginWithGoogle: async () => {},
    logout: async () => {},
    ...overrides,
  });

  it('redirects unauthenticated users to /login?next=<encoded_path>', () => {
    const authValue = createMockAuthContext({ user: null, loading: false });

    let renderedElement: React.ReactElement<{ to: string; replace?: boolean }> | null = null;
    function Consumer() {
      renderedElement = ProtectedRoute({
        children: React.createElement('div', null, 'Protected Content'),
      }) as React.ReactElement<{ to: string; replace?: boolean }>;
      return null;
    }

    renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(Consumer)
        )
      )
    );

    expect(renderedElement).not.toBeNull();
    expect(renderedElement!.type).toBe(Navigate);
    expect(renderedElement!.props.to).toBe('/login?next=%2Fevents');
    expect(renderedElement!.props.replace).toBe(true);
  });

  it('redirects unauthenticated users to /login for /events/new, /events/10/attendees, and /events/10/check-in (FR-8, FR-10, WS7)', () => {
    const authValue = createMockAuthContext({ user: null, loading: false });

    for (const path of ['/events/new', '/events/10/attendees', '/events/10/check-in']) {
      let renderedElement: React.ReactElement<{ to: string; replace?: boolean }> | null = null;
      function Consumer() {
        renderedElement = ProtectedRoute({
          children: React.createElement('div', null, 'Protected Content'),
        }) as React.ReactElement<{ to: string; replace?: boolean }>;
        return null;
      }

      renderToString(
        React.createElement(
          AuthContext.Provider,
          { value: authValue },
          React.createElement(
            MemoryRouter,
            { initialEntries: [path] },
            React.createElement(Consumer)
          )
        )
      );

      expect(renderedElement).not.toBeNull();
      expect(renderedElement!.type).toBe(Navigate);
      expect(renderedElement!.props.to).toBe(`/login?next=${encodeURIComponent(path)}`);
      expect(renderedElement!.props.replace).toBe(true);
    }
  });

  it('displays loading indicator while auth state is resolving', () => {
    const authValue = createMockAuthContext({ user: null, loading: true });

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(
            ProtectedRoute,
            null,
            React.createElement('div', null, 'Protected Content')
          )
        )
      )
    );

    expect(html).toContain('Loading...');
    expect(html).not.toContain('Protected Content');
  });

  it('renders children when user is authenticated', () => {
    const authValue = createMockAuthContext({
      user: { uid: 'user_1', email: 'organizer@example.com' },
      loading: false,
    });

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(
            ProtectedRoute,
            null,
            React.createElement('div', null, 'Protected Event Dashboard')
          )
        )
      )
    );

    expect(html).toContain('Protected Event Dashboard');
  });
});

describe('SiteHeader account bar visibility (T6, FR-7)', () => {
  const createMockAuthContext = (overrides: Partial<AuthContextValue> = {}): AuthContextValue => ({
    user: null,
    token: null,
    loading: false,
    loginWithGoogle: async () => {},
    logout: async () => {},
    ...overrides,
  });

  it('keeps public landing page header clean and logo-only', () => {
    const authValue = createMockAuthContext({
      user: { uid: 'user_1', email: 'organizer@example.com' },
    });

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/'] },
          React.createElement(SiteHeader)
        )
      )
    );

    expect(html).toContain('Seminar Hub');
    expect(html).not.toContain('Sign Out');
    expect(html).not.toContain('organizer@example.com');
  });

  it('displays organizer email and Sign Out button on non-landing pages when authenticated', () => {
    const authValue = createMockAuthContext({
      user: { uid: 'user_1', email: 'organizer@example.com' },
    });

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(SiteHeader)
        )
      )
    );

    expect(html).toContain('Seminar Hub');
    expect(html).toContain('organizer@example.com');
    expect(html).toContain('Sign Out');
  });

  it('does not display account bar when user is not authenticated on non-landing pages', () => {
    const authValue = createMockAuthContext({ user: null });

    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(SiteHeader)
        )
      )
    );

    expect(html).toContain('Seminar Hub');
    expect(html).not.toContain('Sign Out');
  });
});
