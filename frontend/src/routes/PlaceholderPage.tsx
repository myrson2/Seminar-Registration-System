import { Link } from 'react-router';
import AppShell from '../components/AppShell';

interface PlaceholderPageProps {
  title: string;
}

export default function PlaceholderPage({ title }: PlaceholderPageProps) {
  const isNotFound = title.toLowerCase().includes('not found');

  return (
    <AppShell>
      <div style={{ maxWidth: '600px', margin: 'auto', textAlign: 'center', padding: '32px' }}>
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
    </AppShell>
  );
}
