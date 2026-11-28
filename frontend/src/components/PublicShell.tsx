import type { ReactNode } from 'react';
import { Link } from 'react-router';
import SiteFooter from './SiteFooter';

interface PublicShellProps {
  children: ReactNode;
}

export default function PublicShell({ children }: PublicShellProps) {
  return (
    <div className="page-shell">
      <header className="site-header">
        <Link to="/" className="site-header__logo">
          Seminar Hub
        </Link>
      </header>

      <main className="dashboard-main">{children}</main>

      <SiteFooter />
    </div>
  );
}
