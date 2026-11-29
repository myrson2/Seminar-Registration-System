import { Link } from 'react-router';
import AppShell from '../components/AppShell';

interface PlaceholderPageProps {
  title: string;
}

export default function PlaceholderPage({ title }: PlaceholderPageProps) {
  const isNotFound = title.toLowerCase().includes('not found');

  return (
    <AppShell>
      <div className="surface state-empty auth-card">
        <h1 className="dashboard__empty-title">{title}</h1>
        <p className="dashboard__empty-subtitle">
          {isNotFound ? 'The requested page could not be found.' : 'Coming soon'}
        </p>
        <Link
          to="/"
          className="hero__btn hero__btn--primary"
        >
          Return to Home
        </Link>
      </div>
    </AppShell>
  );
}
