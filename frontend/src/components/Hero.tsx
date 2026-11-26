import { Link } from 'react-router';
import { HERO_CONFIG } from './heroConfig';

export default function Hero() {
  return (
    <section className="hero" aria-label="Hero">
      <div className="hero__copy">
        <h1 className="hero__title">Seamless Seminar &amp; Event Management</h1>
        <p className="hero__description">
          Create, coordinate, and host seminars effortlessly with automated registration and attendee check-ins.
        </p>
        <div className="hero__actions">
          <Link
            to={HERO_CONFIG.createEventLink}
            className="hero__btn hero__btn--primary"
          >
            {HERO_CONFIG.createEventLabel}
          </Link>
          <Link
            to={HERO_CONFIG.viewEventsLink}
            className="hero__btn hero__btn--secondary"
          >
            {HERO_CONFIG.viewEventsLabel}
          </Link>
        </div>
      </div>
      <div className="hero__media">
        <img
          src={HERO_CONFIG.imageSrc}
          alt={HERO_CONFIG.imageAlt}
          className="hero__image"
          width="500"
          height="380"
        />
      </div>
    </section>
  );
}
