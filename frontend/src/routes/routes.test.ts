import { describe, it, expect } from 'vitest';
import { ROUTES, CTA_TARGETS, appRoutes } from './index';

describe('Route configuration', () => {
  it('defines the five expected routes', () => {
    const paths = appRoutes.map((r) => r.path);
    expect(paths).toHaveLength(5);
    expect(paths).toContain('/');
    expect(paths).toContain('/events/new');
    expect(paths).toContain('/events');
    expect(paths).toContain('/e/:slug');
    expect(paths).toContain('*');
  });

  it('maps Create Event CTA to /events/new', () => {
    expect(CTA_TARGETS.CREATE_EVENT).toBe('/events/new');
    expect(ROUTES.CREATE_EVENT).toBe('/events/new');
  });

  it('maps View Events CTA to /events', () => {
    expect(CTA_TARGETS.VIEW_EVENTS).toBe('/events');
    expect(ROUTES.VIEW_EVENTS).toBe('/events');
  });

  it('ensures CTAs target valid routes and never target the wildcard route', () => {
    const paths = appRoutes.map((r) => r.path);
    expect(paths).toContain(CTA_TARGETS.CREATE_EVENT);
    expect(paths).toContain(CTA_TARGETS.VIEW_EVENTS);
    expect(CTA_TARGETS.CREATE_EVENT).not.toBe(ROUTES.NOT_FOUND);
    expect(CTA_TARGETS.VIEW_EVENTS).not.toBe(ROUTES.NOT_FOUND);
  });

  it('marks placeholders distinctly from not-found', () => {
    const newEventRoute = appRoutes.find((r) => r.path === '/events/new');
    const viewEventsRoute = appRoutes.find((r) => r.path === '/events');
    const notFoundRoute = appRoutes.find((r) => r.path === '*');

    expect(newEventRoute?.title).toBe('Create Event');
    expect(viewEventsRoute?.title).toBe('View Events');
    expect(notFoundRoute?.title).toBe('Not Found');
  });
});
