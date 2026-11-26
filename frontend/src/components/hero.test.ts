import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { HERO_CONFIG } from './heroConfig';

describe('Hero component tokens and asset references', () => {
  it('has primary CTA "Create Event" pointing to /events/new', () => {
    expect(HERO_CONFIG.createEventLabel).toBe('Create Event');
    expect(HERO_CONFIG.createEventLink).toBe('/events/new');
  });

  it('has secondary CTA "View Events" pointing to /events', () => {
    expect(HERO_CONFIG.viewEventsLabel).toBe('View Events');
    expect(HERO_CONFIG.viewEventsLink).toBe('/events');
  });

  it('references a local SVG image asset with alt text', () => {
    expect(HERO_CONFIG.imageSrc).toBe('/hero.svg');
    expect(HERO_CONFIG.imageSrc).toMatch(/^\/[^/].*\.svg$/);
    expect(HERO_CONFIG.imageAlt).toBeTruthy();
    expect(HERO_CONFIG.imageAlt.length).toBeGreaterThan(5);
  });

  it('verifies that the local hero SVG exists on disk', () => {
    const publicSvgPath = path.resolve(process.cwd(), 'public/hero.svg');
    expect(fs.existsSync(publicSvgPath)).toBe(true);
  });

  it('defines 100dvh layout grid and responsive breakpoint rules in index.css', () => {
    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');

    expect(cssContent).toContain('100dvh');
    expect(cssContent).toContain('grid-template-rows: auto 1fr auto');
    expect(cssContent).toContain('min-height: 44px');
    expect(cssContent).toContain('gap: 12px');
    expect(cssContent).toContain('max-width: 800px');
    expect(cssContent).toContain('max-height: 700px');
    expect(cssContent).toContain('overflow-y: auto');
  });
});
