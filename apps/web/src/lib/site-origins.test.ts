import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSiteOrigins } from './site-origins.js';

afterEach(() => vi.unstubAllGlobals());

describe('createSiteOrigins', () => {
  it('recognizes the configured site and app origins and builds absolute URLs', () => {
    const origins = createSiteOrigins('https://openacademy.dev/', 'https://app.openacademy.dev');

    expect(origins.splitActive).toBe(true);
    expect(origins.hostRole('https://openacademy.dev')).toBe('site');
    expect(origins.hostRole('https://app.openacademy.dev')).toBe('app');
    expect(origins.hostRole('https://preview.vercel.app')).toBe('combined');
    expect(origins.appUrl('/login?redirect=%2Flessons%2Fvectors')).toBe(
      'https://app.openacademy.dev/login?redirect=%2Flessons%2Fvectors',
    );
    expect(origins.siteUrl('/how-it-works')).toBe('https://openacademy.dev/how-it-works');
  });

  it('returns from demo login to the configured or hosted public homepage', () => {
    expect(createSiteOrigins('http://localhost:5187').homeUrl('http://127.0.0.1:5189')).toBe(
      'http://localhost:5187/',
    );
    expect(createSiteOrigins().homeUrl('https://open-academy-demo.vercel.app')).toBe(
      'https://openacademy.dev/',
    );
    expect(createSiteOrigins().homeUrl('https://academy.example.org')).toBe('/');
  });

  it('uses the current browser origin by default', () => {
    vi.stubGlobal('window', { location: { origin: 'https://app.openacademy.dev' } });
    const origins = createSiteOrigins('https://openacademy.dev', 'https://app.openacademy.dev');

    expect(origins.hostRole()).toBe('app');
  });

  it('uses the hosted guest demo on the official public site', () => {
    const origins = createSiteOrigins();

    expect(origins.demoUrl('https://openacademy.dev')).toBe(
      'https://open-academy-demo.vercel.app/',
    );
    expect(origins.demoUrl('https://academy.example.org')).toBeUndefined();
    expect(origins.signInUrl('/login', 'https://openacademy.dev')).toBe(
      'https://open-academy-demo.vercel.app/login',
    );
  });

  it('uses a configured demo and avoids linking to the current origin', () => {
    const origins = createSiteOrigins(
      'https://learn.example.org',
      'https://app.example.org',
      'https://try.example.org/',
    );

    expect(origins.demoUrl('https://learn.example.org')).toBe('https://try.example.org/');
    expect(origins.demoUrl('https://try.example.org')).toBeUndefined();
    expect(origins.signInUrl('/login?redirect=%2Fprogress', 'https://learn.example.org')).toBe(
      'https://try.example.org/login?redirect=%2Fprogress',
    );
    expect(origins.signInUrl('/login', 'https://try.example.org')).toBe('/login');
  });

  it('ignores a demo URL that cannot serve a web app', () => {
    expect(
      createSiteOrigins(undefined, undefined, 'file:///demo').demoUrl('https://example.org'),
    ).toBeUndefined();
  });

  it.each([
    [undefined, 'https://app.openacademy.dev'],
    ['https://openacademy.dev', undefined],
    ['https://openacademy.dev', 'https://openacademy.dev/'],
  ])('keeps combined mode when the split origins are missing or equal', (site, app) => {
    const origins = createSiteOrigins(site, app);

    expect(origins.splitActive).toBe(false);
    expect(origins.hostRole('https://openacademy.dev')).toBe('combined');
    expect(origins.hostRole('https://app.openacademy.dev')).toBe('combined');
    expect(origins.appUrl('/login?next=/')).toBe('/login?next=/');
    expect(origins.siteUrl('/courses')).toBe('/courses');
  });
});
