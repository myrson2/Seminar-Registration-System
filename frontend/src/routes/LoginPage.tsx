import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { apiFetch, ApiError } from '../api/client';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import { auth } from '../lib/firebase';

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { loginWithGoogle, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
      const currentToken = await auth.currentUser?.getIdToken();
      if (!currentToken) {
        throw new Error('Unable to retrieve authentication token');
      }

      await apiFetch<{ id: number; email: string }>('/api/auth/me', {
        token: currentToken,
      });

      const next = searchParams.get('next') || '/events';
      navigate(next, { replace: true });
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'organizer_not_allowed') {
        setError('Your email is not authorized as an organizer. Please contact the administrator.');
      } else if (err instanceof ApiError) {
        setError(err.message || 'Authentication failed. Please try again.');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
      try {
        await logout();
      } catch {
        // Ignore logout cleanup failure
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <SiteHeader />
      <main className="landing-main" style={{ padding: '32px 16px' }}>
        <div
          style={{
            maxWidth: '420px',
            width: '100%',
            margin: 'auto',
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '12px',
            padding: '36px 32px',
            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
            textAlign: 'center',
          }}
        >
          <h1
            style={{
              fontSize: '1.75rem',
              fontWeight: 800,
              color: 'var(--color-text)',
              marginBottom: '8px',
            }}
          >
            Organizer Login
          </h1>
          <p
            style={{
              fontSize: '0.9375rem',
              color: 'var(--color-muted)',
              marginBottom: '28px',
            }}
          >
            Sign in with your Google account to manage seminar events.
          </p>

          {error && (
            <div
              role="alert"
              style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#dc2626',
                borderRadius: '8px',
                padding: '12px 16px',
                fontSize: '0.875rem',
                marginBottom: '20px',
                textAlign: 'left',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={submitting}
            className="hero__btn hero__btn--primary"
            style={{
              width: '100%',
              cursor: submitting ? 'not-allowed' : 'pointer',
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? 'Signing in...' : 'Sign in with Google'}
          </button>

          <div style={{ marginTop: '24px' }}>
            <Link
              to="/"
              style={{
                fontSize: '0.875rem',
                color: 'var(--color-muted)',
                textDecoration: 'none',
              }}
            >
              ← Back to Home
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
