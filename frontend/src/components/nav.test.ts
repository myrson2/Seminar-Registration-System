import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import * as fs from 'node:fs';
import * as path from 'node:path';
import AppShell, { NAV_ITEMS, signOutOrganizer } from './AppShell';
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

function renderShell(authValue: AuthContextValue, initialEntry = '/'): string {
  return renderToString(
    React.createElement(
      AuthContext.Provider,
      { value: authValue },
      React.createElement(
        MemoryRouter,
        { initialEntries: [initialEntry] },
        React.createElement(AppShell, null, React.createElement('div', null, 'Shell Body'))
      )
    )
  );
}

describe('AppShell navigation and auth states (FR-2, US-2, S1)', () => {
  it('defines strictly two centered navigation items: Home (/) and Events (/events)', () => {
    expect(NAV_ITEMS).toEqual([
      { label: 'Home', to: '/' },
      { label: 'Events', to: '/events' },
    ]);
    expect(NAV_ITEMS).toHaveLength(2);
  });

  it('orders header slots left (logo), center (Home/Events nav), and right (auth control) with 3-column CSS grid', () => {
    const html = renderShell(createAuthValue({ user: null }));

    const leftIdx = html.indexOf('app-shell__left');
    const navIdx = html.indexOf('app-shell__nav');
    const authIdx = html.indexOf('app-shell__auth');

    expect(leftIdx).toBeGreaterThan(-1);
    expect(navIdx).toBeGreaterThan(leftIdx);
    expect(authIdx).toBeGreaterThan(navIdx);

    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');
    expect(cssContent).toContain('grid-template-columns: 1fr auto 1fr');
  });

  it('shows Home, Events, and Sign in when signed out, with no Sign Out and no Register (S1)', () => {
    const html = renderShell(createAuthValue({ user: null }));

    expect(html).toContain('Seminar Hub');
    expect(html).toContain('>Home<');
    expect(html).toContain('href="/"');
    expect(html).toContain('>Events<');
    expect(html).toContain('href="/events"');
    expect(html).toContain('>Sign in<');
    expect(html).toContain('href="/login"');

    expect(html).not.toContain('Sign Out');
    expect(html).not.toMatch(/\bRegister\b/i);
    expect(html).not.toMatch(/Sign\s*up/i);

    const navSection = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
    const navLinks = navSection.match(/<a\b/g) ?? [];
    expect(navLinks).toHaveLength(2);
  });

  it('shows organizer email and Sign Out when signed in, with no Sign in and no Register (S1)', () => {
    const html = renderShell(
      createAuthValue({
        user: { uid: 'u1', email: 'organizer@example.com' },
        token: 'valid-token',
      }),
      '/events'
    );

    expect(html).toContain('Seminar Hub');
    expect(html).toContain('>Home<');
    expect(html).toContain('>Events<');
    expect(html).toContain('organizer@example.com');
    expect(html).toContain('>Sign Out<');

    expect(html).not.toContain('>Sign in<');
    expect(html).not.toMatch(/\bRegister\b/i);
    expect(html).not.toMatch(/Sign\s*up/i);

    const navSection = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
    const navLinks = navSection.match(/<a\b/g) ?? [];
    expect(navLinks).toHaveLength(2);
  });

  it('invokes logout and navigates to /login on Sign Out (FR-7)', async () => {
    const logoutMock = vi.fn().mockResolvedValue(undefined);
    const navigateMock = vi.fn();

    await signOutOrganizer(logoutMock, navigateMock);

    expect(logoutMock).toHaveBeenCalledTimes(1);
    expect(navigateMock).toHaveBeenCalledWith('/login');
  });
});
