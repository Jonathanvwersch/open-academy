type HostRole = 'site' | 'app' | 'combined';

const openAcademyOrigin = 'https://openacademy.dev';
const openAcademyAppOrigin = 'https://app.openacademy.dev';
const openAcademyDemoOrigin = 'https://open-academy-demo.vercel.app';

function asOrigin(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

export function createSiteOrigins(
  siteOriginValue?: string,
  appOriginValue?: string,
  demoOriginValue?: string,
) {
  const siteOrigin = asOrigin(siteOriginValue);
  const appOrigin = asOrigin(appOriginValue);
  const demoOrigin = asOrigin(demoOriginValue);
  const splitActive =
    siteOrigin !== undefined && appOrigin !== undefined && siteOrigin !== appOrigin;
  const guestHost = (origin: string) =>
    demoOrigin ?? (origin === openAcademyOrigin ? openAcademyAppOrigin : undefined);

  return {
    splitActive,
    hostRole(origin = typeof window === 'undefined' ? '' : window.location.origin): HostRole {
      if (!splitActive) return 'combined';
      if (origin === siteOrigin) return 'site';
      if (origin === appOrigin) return 'app';
      return 'combined';
    },
    signInUrl(
      pathAndSearch = '/login',
      origin = typeof window === 'undefined' ? '' : window.location.origin,
    ) {
      if (origin !== siteOrigin && origin !== openAcademyOrigin) return pathAndSearch;
      const learnerOrigin = guestHost(origin) ?? (splitActive ? appOrigin : undefined);
      return learnerOrigin && learnerOrigin !== origin
        ? new URL(pathAndSearch, learnerOrigin).href
        : pathAndSearch;
    },
    appUrl(pathAndSearch: string) {
      return splitActive && appOrigin ? new URL(pathAndSearch, appOrigin).href : pathAndSearch;
    },
    homeUrl(origin = typeof window === 'undefined' ? '' : window.location.origin) {
      const home =
        siteOrigin ??
        (origin === openAcademyDemoOrigin || origin === openAcademyAppOrigin
          ? openAcademyOrigin
          : undefined);
      return home && home !== origin ? new URL('/', home).href : '/';
    },
    siteUrl(path: string) {
      return splitActive && siteOrigin ? new URL(path, siteOrigin).href : path;
    },
    demoUrl(origin = typeof window === 'undefined' ? '' : window.location.origin) {
      const destination = guestHost(origin);
      return destination && destination !== origin ? new URL('/demo', destination).href : undefined;
    },
  };
}

const siteOrigins = createSiteOrigins(
  import.meta.env.VITE_SITE_ORIGIN,
  import.meta.env.VITE_APP_ORIGIN,
  import.meta.env.VITE_DEMO_ORIGIN,
);

export const hostRole = siteOrigins.hostRole;
export const appUrl = siteOrigins.appUrl;
export const homeUrl = siteOrigins.homeUrl;
export const siteUrl = siteOrigins.siteUrl;
export const demoUrl = siteOrigins.demoUrl;
export const signInUrl = siteOrigins.signInUrl;
