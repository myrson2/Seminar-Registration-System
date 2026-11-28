import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Navigate } from 'react-router';
import LoginPage, { resolveReturnPath, completeOrganizerLogin } from './LoginPage';
import ProtectedRoute from '../components/ProtectedRoute';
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

describe('Login return-path handoff and redirect guard (FR-3, US-2, S1)', () => {
  it('preserves valid internal return paths and defaults unsafe or missing values to /events', () => {
    expect(resolveReturnPath('/events')).toBe('/events');
    expect(resolveReturnPath('/events/new')).toBe('/events/new');
    expect(resolveReturnPath(null)).toBe('/events');
    expect(resolveReturnPath('')).toBe('/events');
    expect(resolveReturnPath('https://evil.example/steal')).toBe('/events');
    expect(resolveReturnPath('//evil.example')).toBe('/events');
    expect(resolveReturnPath('/login')).toBe('/events');
    expect(resolveReturnPath('/login?next=/events')).toBe('/events');
  });

  it('redirects direct /events access while signed out to /login preserving /events return path', () => {
    let navElement: React.ReactElement<{ to: string; replace?: boolean }> | null = null;
    function GuardProbe() {
      navElement = ProtectedRoute({
        children: React.createElement('div', null, 'Dashboard Protected'),
      }) as React.ReactElement<{ to: string; replace?: boolean }>;
      return null;
    }

    renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue({ user: null }) },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/events'] },
          React.createElement(GuardProbe)
        )
      )
    );

    expect(navElement).not.toBeNull();
    expect(navElement!.type).toBe(Navigate);
    expect(navElement!.props.replace).toBe(true);

    const query = navElement!.props.to.split('?')[1] ?? '';
    const decodedNext = new URLSearchParams(query).get('next');
    expect(resolveReturnPath(decodedNext)).toBe('/events');
  });

  it('renders /login?next=/events inside AppShell with Google sign-in only and no Register (S1)', () => {
    const html = renderToString(
      React.createElement(
        AuthContext.Provider,
        { value: createAuthValue({ user: null }) },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/login?next=/events'] },
          React.createElement(LoginPage)
        )
      )
    );

    expect(html).toContain('>Home<');
    expect(html).toContain('>Events<');
    expect(html).toContain('>Sign in<');
    expect(html).toContain('Sign in with Google');
    expect(html).not.toMatch(/\bRegister\b/i);
    expect(html).not.toMatch(/Sign\s*up/i);
  });

  it('redirects already-authenticated organizer away from /login?next=/events with replace=true (back-navigation guard)', () => {
    let loginResult: React.ReactElement<{ to: string; replace?: boolean }> | null = null;
    function LoginProbe() {
      loginResult = LoginPage() as React.ReactElement<{ to: string; replace?: boolean }>;
      return null;
    }

    renderToString(
      React.createElement(
        AuthContext.Provider,
        {
          value: createAuthValue({
            user: { uid: 'u1', email: 'organizer@example.com' },
            token: 'tok',
            loading: false,
          }),
        },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/login?next=/events'] },
          React.createElement(LoginProbe)
        )
      )
    );

    expect(loginResult).not.toBeNull();
    expect(loginResult!.type).toBe(Navigate);
    expect(loginResult!.props.to).toBe('/events');
    expect(loginResult!.props.replace).toBe(true);
  });

  it('completes Google login and navigates with replace=true to preserved return path', async () => {
    const loginWithGoogle = vi.fn().mockResolvedValue(undefined);
    const getToken = vi.fn().mockResolvedValue('firebase-id-token');
    const verifyMe = vi.fn().mockResolvedValue({ id: 1, email: 'organizer@example.com' });
    const navigate = vi.fn();

    await completeOrganizerLogin({
      loginWithGoogle,
      getToken,
      verifyMe,
      rawNext: '/events',
      navigate,
    });

    expect(loginWithGoogle).toHaveBeenCalledTimes(1);
    expect(verifyMe).toHaveBeenCalledWith('firebase-id-token');
    expect(navigate).toHaveBeenCalledWith('/events', { replace: true });
  });
});
