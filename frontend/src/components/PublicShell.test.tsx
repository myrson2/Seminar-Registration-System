import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import PublicShell from './PublicShell';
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

describe('PublicShell anonymous layout isolation (FR-8, S1, Axiom 6)', () => {
  it('renders brand header link to /, dashboard-main content slot, and SiteFooter inside page-shell', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/e/ai-seminar']}>
        <PublicShell>
          <div>Public Event Body</div>
        </PublicShell>
      </MemoryRouter>
    );

    expect(html).toContain('class="page-shell"');
    expect(html).toContain('class="site-header"');
    expect(html).toContain('class="site-header__logo"');
    expect(html).toContain('href="/"');
    expect(html).toContain('Seminar Hub');
    expect(html).toContain('class="dashboard-main"');
    expect(html).toContain('Public Event Body');
    expect(html).toContain('Seminar Registration System');
  });

  it('never renders organizer navigation or auth controls when signed out', () => {
    const html = renderToString(
      <AuthContext.Provider value={createAuthValue({ user: null, token: null })}>
        <MemoryRouter initialEntries={['/e/ai-seminar']}>
          <PublicShell>
            <div>Anonymous Content</div>
          </PublicShell>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(html).toContain('Seminar Hub');
    expect(html).toContain('Anonymous Content');
    expect(html).not.toContain('Sign in');
    expect(html).not.toContain('Sign Out');
    expect(html).not.toContain('organizer@example.com');
    expect(html).not.toContain('/events');
  });

  it('never renders organizer email, Sign Out, Sign in, or /events link even when an organizer is signed in', () => {
    const html = renderToString(
      <AuthContext.Provider
        value={createAuthValue({
          user: { uid: 'u1', email: 'organizer@example.com' },
          token: 'tok',
          loading: false,
        })}
      >
        <MemoryRouter initialEntries={['/e/ai-seminar']}>
          <PublicShell>
            <div>Public Registration View</div>
          </PublicShell>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(html).toContain('Seminar Hub');
    expect(html).toContain('Public Registration View');
    expect(html).not.toContain('Sign in');
    expect(html).not.toContain('Sign Out');
    expect(html).not.toContain('organizer@example.com');
    expect(html).not.toContain('/events');
  });
});
