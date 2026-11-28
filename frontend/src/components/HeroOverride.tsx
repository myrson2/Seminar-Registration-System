import { Link } from 'react-router';
import { useAuth, type User } from '../context/AuthContext';

export const HERO_CTA_LABEL = 'View the app';
export const HERO_IMAGE_SRC = '/hero.svg';
export const HERO_IMAGE_ALT = 'Seminar presentation and audience';

// eslint-disable-next-line react-refresh/only-export-components
export function getHeroAction(user: User | null): string {
  return user ? '/events' : '/login?next=/events';
}

export default function HeroOverride() {
  const { user } = useAuth();
  const heroAction = getHeroAction(user);

  return (
    <section className="hero" aria-label="Hero">
      <div className="hero__copy">
        <h1 className="hero__title">Seamless Seminar &amp; Event Management</h1>
        <p className="hero__description">
          Create, coordinate, and host seminars effortlessly with automated registration and attendee check-ins.
        </p>
        <div className="hero__actions">
          <Link to={heroAction} className="hero__btn hero__btn--primary">
            {HERO_CTA_LABEL}
          </Link>
        </div>
      </div>
      <div className="hero__media">
        <img
          src={HERO_IMAGE_SRC}
          alt={HERO_IMAGE_ALT}
          className="hero__image"
          width="500"
          height="380"
        />
      </div>
    </section>
  );
}
