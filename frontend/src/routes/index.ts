export { default as LandingPage } from './LandingPage';
export { default as LoginPage } from './LoginPage';
export { default as DashboardPage } from './DashboardPage';
export { default as PublicEventPage } from './PublicEventPage';
export { default as PlaceholderPage } from './PlaceholderPage';
export { default as CheckInPage } from './CheckInPage';

export interface RouteItem {
  path: string;
  title: string;
  isPlaceholder?: boolean;
}

export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  CREATE_EVENT: '/events/new',
  VIEW_EVENTS: '/events',
  CHECK_IN: '/events/:eventId/check-in',
  PUBLIC_EVENT: '/e/:slug',
  NOT_FOUND: '*',
} as const;

export const CTA_TARGETS = {
  CREATE_EVENT: '/events/new',
  VIEW_EVENTS: '/events',
} as const;

export const appRoutes: RouteItem[] = [
  { path: ROUTES.HOME, title: 'Landing' },
  { path: ROUTES.LOGIN, title: 'Login' },
  { path: ROUTES.CREATE_EVENT, title: 'Create Event', isPlaceholder: true },
  { path: ROUTES.VIEW_EVENTS, title: 'View Events', isPlaceholder: true },
  { path: ROUTES.CHECK_IN, title: 'Check In' },
  { path: ROUTES.PUBLIC_EVENT, title: 'Public Event' },
  { path: ROUTES.NOT_FOUND, title: 'Not Found', isPlaceholder: true },
];
