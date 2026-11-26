import SiteHeader from '../components/SiteHeader';
import Hero from '../components/Hero';
import SiteFooter from '../components/SiteFooter';

export default function LandingPage() {
  return (
    <div className="page-shell">
      <SiteHeader />
      <main className="landing-main">
        <Hero />
      </main>
      <SiteFooter />
    </div>
  );
}
