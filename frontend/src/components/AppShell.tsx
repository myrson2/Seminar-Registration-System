import type { ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import SiteFooter from './SiteFooter';

// eslint-disable-next-line react-refresh/only-export-components
export const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Events', to: '/events' },
] as const;

// eslint-disable-next-line react-refresh/only-export-components
export async function signOutOrganizer(
  logout: () => Promise<void>,
  navigate: (to: string) => void
): Promise<void> {
  await logout();
  navigate('/login');
}

interface AppShellProps {
  children?: ReactNode;
  mainClassName?: string;
}

export default function AppShell({ children, mainClassName = 'landing-main' }: AppShellProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="page-shell">
      <header className="site-header">
        <div className="site-header__container">
          <div className="app-shell__left">
            <Link to="/" className="site-header__logo">
              Seminar Hub
            </Link>
          </div>

          <nav className="app-shell__nav" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={
                    isActive
                      ? 'app-shell__link app-shell__link--active'
                      : 'app-shell__link'
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="app-shell__auth">
            {user ? (
              <>
                <span className="site-header__email">{user.email}</span>
                <button
                  type="button"
                  onClick={() => {
                    void signOutOrganizer(logout, navigate);
                  }}
                  className="app-shell__signout"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <Link to="/login" className="app-shell__signin">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className={mainClassName}>{children ?? <Outlet />}</main>

      <SiteFooter />
    </div>
  );
}
