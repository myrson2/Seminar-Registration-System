import { useContext } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { AuthContext } from '../context/AuthContext';

export default function SiteHeader() {
  const location = useLocation();
  const navigate = useNavigate();

  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const logout = auth?.logout ?? (async () => {});

  const isLandingPage = location.pathname === '/';
  const showAccountBar = !isLandingPage && user !== null;

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="site-header">
      <div
        className="site-header__container"
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Link
          to="/"
          className="site-header__logo"
          style={{ textDecoration: 'none', color: 'inherit' }}
        >
          Seminar Hub
        </Link>
        {showAccountBar && (
          <div
            className="site-header__account"
            style={{ display: 'flex', alignItems: 'center', gap: '16px' }}
          >
            <span
              className="site-header__email"
              style={{ fontSize: '0.875rem', color: 'var(--color-muted)' }}
            >
              {user.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="hero__btn hero__btn--secondary"
              style={{ minHeight: '32px', padding: '0 12px', fontSize: '0.875rem' }}
            >
              Sign Out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
