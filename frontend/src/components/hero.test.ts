import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import * as fs from 'node:fs';
import * as path from 'node:path';
import HeroOverride, { getHeroAction, HERO_CTA_LABEL } from './HeroOverride';
import LandingPage from '../routes/LandingPage';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    token: null,
    loading: false,
    loginWithGoogle: async () => {},
    logout: async () => {},
    ...overrides,
  };
}

function renderWithAuth(element: React.ReactElement, authValue: AuthContextValue): string {
  return renderToString(
    React.createElement(
      AuthContext.Provider,
      { value: authValue },
      React.createElement(MemoryRouter, { initialEntries: ['/'] }, element)
    )
  );
}

describe('HeroOverride single-CTA behavior (FR-1, US-1)', () => {
  it('computes target /login?next=/events when signed out and /events when signed in', () => {
    expect(HERO_CTA_LABEL).toBe('View the app');
    expect(getHeroAction(null)).toBe('/login?next=/events');
    expect(getHeroAction({ uid: 'u1', email: 'organizer@example.com' })).toBe('/events');
  });

  it('renders exactly one primary CTA "View the app" pointing to /login?next=/events when signed out', () => {
    const html = renderWithAuth(
      React.createElement(HeroOverride),
      createAuthValue({ user: null })
    );

    expect(html).toContain('View the app');
    expect(html).toContain('href="/login?next=/events"');
    expect(html).not.toContain('Create Event');
    expect(html).not.toContain('View Events');

    const ctaMatches = html.match(/class="[^"]*hero__btn\b[^"]*"/g) ?? [];
    expect(ctaMatches).toHaveLength(1);
    expect(ctaMatches[0]).toContain('hero__btn--primary');
  });

  it('renders exactly one primary CTA "View the app" pointing to /events when signed in', () => {
    const html = renderWithAuth(
      React.createElement(HeroOverride),
      createAuthValue({ user: { uid: 'u1', email: 'organizer@example.com' }, token: 'tok' })
    );

    expect(html).toContain('View the app');
    expect(html).toContain('href="/events"');
    expect(html).not.toContain('Create Event');
    expect(html).not.toContain('View Events');

    const ctaMatches = html.match(/class="[^"]*hero__btn\b[^"]*"/g) ?? [];
    expect(ctaMatches).toHaveLength(1);
  });

  it('mounts HeroOverride on LandingPage with local /hero.svg and simple footer', () => {
    const html = renderWithAuth(
      React.createElement(LandingPage),
      createAuthValue({ user: null })
    );

    expect(html).toContain('View the app');
    expect(html).not.toContain('Create Event');
    expect(html).not.toContain('View Events');
    expect(html).toContain('src="/hero.svg"');
    expect(html).toContain('alt="Seminar presentation and audience"');
    expect(html).toContain('Seminar Registration System');
  });

  it('verifies local hero SVG exists on disk and index.css preserves 100dvh responsive grid', () => {
    const publicSvgPath = path.resolve(process.cwd(), 'public/hero.svg');
    expect(fs.existsSync(publicSvgPath)).toBe(true);

    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');

    expect(cssContent).toContain('100dvh');
    expect(cssContent).toContain('grid-template-rows: auto 1fr auto');
    expect(cssContent).toContain('min-height: 44px');
    expect(cssContent).toContain('max-width: 800px');
    expect(cssContent).toContain('max-height: 700px');
    expect(cssContent).toContain('overflow-y: auto');
  });
});
