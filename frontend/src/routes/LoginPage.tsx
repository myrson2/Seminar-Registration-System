import { useState, type JSX } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { apiFetch, ApiError } from '../api/client';
import AppShell from '../components/AppShell';
import { auth } from '../lib/firebase';

// eslint-disable-next-line react-refresh/only-export-components
export function resolveReturnPath(rawNext: string | null | undefined): string {
  if (
    !rawNext ||
    !rawNext.startsWith('/') ||
    rawNext.startsWith('//') ||
    rawNext === '/login' ||
    rawNext.startsWith('/login?') ||
    rawNext.startsWith('/login/')
  ) {
    return '/events';
  }
  return rawNext;
}

export interface CompleteLoginOptions {
  loginWithGoogle: () => Promise<void>;
  getToken: () => Promise<string | undefined>;
  verifyMe: (token: string) => Promise<{ id: number; email: string }>;
  rawNext: string | null | undefined;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export async function completeOrganizerLogin({
  loginWithGoogle,
  getToken,
  verifyMe,
  rawNext,
  navigate,
}: CompleteLoginOptions): Promise<void> {
  await loginWithGoogle();
  const currentToken = await getToken();
  if (!currentToken) {
    throw new Error('Unable to retrieve authentication token');
  }
  await verifyMe(currentToken);
  navigate(resolveReturnPath(rawNext), { replace: true });
}

export interface LoginPageProps {
  initialError?: string | null;
  initialSubmitting?: boolean;
}

function LoginPage(props: LoginPageProps): JSX.Element;
function LoginPage(): JSX.Element;
function LoginPage({
  initialError,
  initialSubmitting,
}: LoginPageProps = {}) {
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [submitting, setSubmitting] = useState(initialSubmitting ?? false);
  const { user, loading, loginWithGoogle, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const returnPath = resolveReturnPath(searchParams.get('next'));

  if (!loading && user && !submitting && !error) {
    return <Navigate to={returnPath} replace />;
  }

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await completeOrganizerLogin({
        loginWithGoogle,
        getToken: () => auth.currentUser?.getIdToken() ?? Promise.resolve(undefined),
        verifyMe: (token) =>
          apiFetch<{ id: number; email: string }>('/api/auth/me', { token }),
        rawNext: searchParams.get('next'),
        navigate,
      });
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
    <AppShell>
      <div className="surface auth-card">
        <h1>Organizer Login</h1>
        <p>Sign in with your Google account to manage seminar events.</p>

        {error && (
          <div id="login-error" role="alert" className="alert alert--error">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={submitting}
          aria-busy={submitting || undefined}
          aria-describedby={error ? 'login-error' : undefined}
          className="hero__btn hero__btn--primary hero__btn--block"
        >
          {submitting ? 'Signing in...' : 'Sign in with Google'}
        </button>

        <div className="auth-card__footer">
          <Link to="/" className="back-link">
            ← Back to Home
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

export default LoginPage;
