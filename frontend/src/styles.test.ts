import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { AuthContext, type AuthContextValue } from './context/AuthContext';
import LoginPage from './routes/LoginPage';
import DashboardPage from './routes/DashboardPage';
import CreateEventPage from './routes/CreateEventPage';
import EventAttendeesPage from './routes/EventAttendeesPage';
import CheckInPage from './routes/CheckInPage';
import { PublicEventView } from './routes/PublicEventPage';
import PlaceholderPage from './routes/PlaceholderPage';

const INDEX_CSS_PATH = path.resolve(__dirname, 'index.css');
const cssContent = fs.readFileSync(INDEX_CSS_PATH, 'utf-8');

const ORIGINAL_SEVEN_TOKENS: Record<string, string> = {
  '--color-bg': '#f8fafc',
  '--color-surface': '#ffffff',
  '--color-text': '#0f172a',
  '--color-muted': '#64748b',
  '--color-primary': '#2563eb',
  '--color-primary-hover': '#1d4ed8',
  '--color-border': '#e2e8f0',
};

const REQUIRED_TOKENS = [
  '--color-bg',
  '--color-surface',
  '--color-text',
  '--color-muted',
  '--color-primary',
  '--color-primary-hover',
  '--color-border',
  '--color-surface-alt',
  '--color-footer-text',
  '--color-hover-bg',
  '--color-hover-border',
  '--color-error-bg',
  '--color-error-border',
  '--color-error-text',
  '--color-success-bg',
  '--color-success-border',
  '--color-success-text',
  '--color-success-strong-bg',
  '--color-neutral-bg',
  '--color-neutral-text',
  '--color-neutral-strong-text',
  '--color-warning-bg',
  '--color-warning-border',
  '--color-warning-text',
  '--color-warning-strong-bg',
  '--color-failed-bg',
  '--color-failed-text',
  '--space-1',
  '--space-2',
  '--space-3',
  '--space-4',
  '--space-5',
  '--space-6',
  '--space-8',
  '--space-12',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius-pill',
  '--shadow-sm',
  '--shadow-md',
  '--text-xs',
  '--text-sm',
  '--text-base',
  '--text-md',
  '--text-lg',
  '--text-xl',
  '--text-2xl',
  '--text-hero',
  '--transition-fast',
  '--focus-ring-width',
  '--focus-ring-offset',
  '--header-height',
  '--content-max',
  '--hero-max',
];

const PRESERVED_SELECTORS = [
  'page-shell',
  'site-header',
  'site-header__container',
  'site-header__logo',
  'site-header__email',
  'app-shell__left',
  'app-shell__nav',
  'app-shell__link',
  'app-shell__link--active',
  'app-shell__auth',
  'app-shell__signin',
  'app-shell__signout',
  'landing-main',
  'dashboard-main',
  'hero',
  'hero__copy',
  'hero__title',
  'hero__description',
  'hero__actions',
  'hero__btn',
  'hero__btn--primary',
  'hero__btn--secondary',
  'hero__media',
  'hero__image',
  'site-footer',
  'site-footer__text',
  'dashboard',
  'dashboard__empty',
  'dashboard__empty-title',
  'dashboard__empty-subtitle',
  'dashboard__section',
  'dashboard__section-header',
  'dashboard__section-title',
  'dashboard__empty-note',
  'dashboard__grid',
  'dashboard__card',
  'dashboard__card-top',
  'dashboard__card-title',
  'dashboard__card-meta',
  'dashboard__card-share',
  'dashboard__badge',
  'dashboard__badge--open',
  'dashboard__badge--closed',
];

function createAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: { uid: 'u1', email: 'organizer@example.com' },
    token: 'tok-1',
    loading: false,
    loginWithGoogle: async () => {},
    logout: async () => {},
    ...overrides,
  };
}

describe('Styles token and architecture contract (FR-1, FR-2, FR-4, FR-11)', () => {
  it('preserves the original seven tokens byte-identical and includes all required semantic tokens in :root', () => {
    const rootMatch = cssContent.match(/:root\s*\{([^}]+)\}/);
    expect(rootMatch).toBeTruthy();
    const rootBody = rootMatch![1];

    for (const [key, value] of Object.entries(ORIGINAL_SEVEN_TOKENS)) {
      const regex = new RegExp(`${key}\\s*:\\s*${value}\\s*;`);
      expect(rootBody, `Expected original token ${key}: ${value}`).toMatch(regex);
    }

    for (const token of REQUIRED_TOKENS) {
      expect(rootBody, `Expected required token ${token}`).toContain(token);
    }
  });

  it('contains every preserved FR-4 legacy selector in index.css', () => {
    for (const sel of PRESERVED_SELECTORS) {
      expect(cssContent, `Expected selector .${sel} in index.css`).toMatch(new RegExp(`\\.${sel}\\b`));
    }
  });

  it('contains no hardcoded hex color literals outside the :root token block (FR-11)', () => {
    const rootEndIndex = cssContent.indexOf('}');
    expect(rootEndIndex).toBeGreaterThan(0);
    const afterRoot = cssContent.slice(rootEndIndex + 1);

    const hexMatches = afterRoot.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    expect(hexMatches, `Found unexpected hex literals outside :root: ${hexMatches.join(', ')}`).toEqual([]);
  });

  it('does not include forbidden frameworks or dark mode block (FR-8, FR-9)', () => {
    expect(cssContent).not.toContain('prefers-color-scheme');
    expect(cssContent).not.toContain('@tailwind');
  });
});

describe('Zero inline styles contract across route components (FR-5)', () => {
  it('LoginPage renders with zero inline styles', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuth({ user: null }) },
        React.createElement(MemoryRouter, { initialEntries: ['/login'] }, React.createElement(LoginPage))
      )
    );
    expect(html).not.toContain('style="');
  });

  it('DashboardPage renders with zero inline styles', () => {
    const sampleEvent = {
      id: 1,
      slug: 'k7f2q9ab',
      title: 'Demo Seminar',
      starts_at: '2026-12-10T09:00:00',
      capacity: 50,
      status: 'open' as const,
      registered_count: 5,
    };
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuth() },
        React.createElement(MemoryRouter, { initialEntries: ['/events'] }, React.createElement(DashboardPage, { initialEvents: [sampleEvent] }))
      )
    );
    expect(html).not.toContain('style="');
  });

  it('CreateEventPage renders with zero inline styles', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuth() },
        React.createElement(MemoryRouter, { initialEntries: ['/events/new'] }, React.createElement(CreateEventPage))
      )
    );
    expect(html).not.toContain('style="');
  });

  it('EventAttendeesPage renders with zero inline styles', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuth() },
        React.createElement(MemoryRouter, { initialEntries: ['/events/1/attendees'] }, React.createElement(EventAttendeesPage))
      )
    );
    expect(html).not.toContain('style="');
  });

  it('CheckInPage renders with zero inline styles', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuth() },
        React.createElement(MemoryRouter, { initialEntries: ['/events/1/check-in'] }, React.createElement(CheckInPage))
      )
    );
    expect(html).not.toContain('style="');
  });

  it('PublicEventView renders with zero inline styles', () => {
    const sampleEvent = {
      slug: 'k7f2q9ab',
      title: 'Demo Seminar',
      description: 'Public test',
      location: 'Hall A',
      starts_at: '2026-12-10T09:00:00',
      ends_at: '2026-12-10T12:00:00',
      capacity: 50,
      status: 'open' as const,
      registered_count: 5,
    };
    const html = renderToString(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/e/k7f2q9ab'] },
        React.createElement(PublicEventView, {
          loading: false,
          event: sampleEvent,
          formData: { full_name: '', email: '', organization: '', contact_number: '' },
          onFieldChange: () => {},
          onSubmit: () => {},
          submitting: false,
          error: null,
          receipt: null,
        })
      )
    );
    expect(html).not.toContain('style="');
  });

  it('PlaceholderPage renders with zero inline styles', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuth({ user: null }) },
        React.createElement(MemoryRouter, null, React.createElement(PlaceholderPage, { title: 'Not Found' }))
      )
    );
    expect(html).not.toContain('style="');
  });

  it('renders check-in results with role="status", aria-live="polite", and distinct badge classes (FR-6, FR-11)', () => {
    const eventFixture = {
      id: 1,
      slug: 'k7f2q9ab',
      title: 'Demo Seminar',
      description: 'Test',
      location: 'Hall A',
      starts_at: '2026-12-10T09:00:00',
      ends_at: '2026-12-10T12:00:00',
      capacity: 50,
      status: 'open' as const,
      registered_count: 5,
      created_at: '2026-11-20T08:00:00',
      updated_at: '2026-11-20T08:00:00',
    };

    const checkedInHtml = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuth() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events/1/check-in'] },
          React.createElement(CheckInPage, {
            initialEvent: eventFixture,
            initialResult: {
              result: 'checked_in',
              checked_in_at: '2026-11-28T10:00:00',
              attendee: { full_name: 'Dr. Jane', email: 'jane@example.com', checked_in_at: '2026-11-28T10:00:00' },
            },
          })
        )
      )
    );
    expect(checkedInHtml).toContain('role="status"');
    expect(checkedInHtml).toContain('aria-live="polite"');
    expect(checkedInHtml).toContain('badge--checked-in');
    expect(checkedInHtml).not.toContain('style="');

    const alreadyCheckedInHtml = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuth() },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events/1/check-in'] },
          React.createElement(CheckInPage, {
            initialEvent: eventFixture,
            initialResult: {
              result: 'already_checked_in',
              checked_in_at: '2026-11-28T10:00:00',
              attendee: { full_name: 'Dr. Jane', email: 'jane@example.com', checked_in_at: '2026-11-28T10:00:00' },
            },
          })
        )
      )
    );
    expect(alreadyCheckedInHtml).toContain('badge--already-checked-in');
    expect(alreadyCheckedInHtml).not.toContain('style="');
  });

  it('includes the 620px media query with mobile layout adjustments (FR-7)', () => {
    expect(cssContent).toContain('@media (max-width: 620px)');
    expect(cssContent).toContain('@media (max-width: 800px), (max-height: 700px)');
  });
});
