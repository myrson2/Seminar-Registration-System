import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children?: React.ReactNode;
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-shell">
        <main className="landing-main" style={{ textAlign: 'center', padding: '32px' }}>
          <div style={{ maxWidth: '600px', margin: 'auto' }}>
            <p style={{ fontSize: '1.125rem', color: '#64748b' }}>Loading...</p>
          </div>
        </main>
      </div>
    );
  }

  if (!user) {
    const next = encodeURIComponent(location.pathname);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
