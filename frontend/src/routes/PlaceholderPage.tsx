import { Link } from 'react-router';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';

interface PlaceholderPageProps {
  title: string;
}

export default function PlaceholderPage({ title }: PlaceholderPageProps) {
  const isNotFound = title.toLowerCase().includes('not found');

  return (
    <div className="page-shell">
      <SiteHeader />
      <main className="landing-main" style={{ textAlign: 'center', padding: '32px' }}>
        <div style={{ maxWidth: '600px', margin: 'auto' }}>
          <h1 style={{ fontSize: '2rem', marginBottom: '16px', color: '#0f172a' }}>{title}</h1>
          <p style={{ fontSize: '1.125rem', color: '#64748b', marginBottom: '24px' }}>
            {isNotFound ? 'The requested page could not be found.' : 'Coming soon'}
          </p>
          <Link
            to="/"
            className="hero__btn hero__btn--primary"
            style={{ display: 'inline-flex' }}
          >
            Return to Home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
