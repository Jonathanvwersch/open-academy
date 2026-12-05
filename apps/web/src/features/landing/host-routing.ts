import { isPublicOnlyPath, isPublicPath, normalizePath } from './public-paths.js';

type HostAuth = {
  authRequired: boolean;
  authenticated: boolean;
  demo?: { ttlHours: number } | null;
};

type RouteRedirect =
  | { type: 'redirect'; href: string; reloadDocument: true }
  | {
      type: 'redirect';
      to: '/' | '/login';
      search?: { redirect: string };
    };

type HostRouteDecision =
  | { type: 'auth' }
  | { type: 'render'; auth: HostAuth | undefined }
  | RouteRedirect;

export function resolveHostRoute({
  role,
  pathname,
  search,
  auth,
  appUrl,
  signInUrl,
  siteUrl,
}: {
  role: 'site' | 'app' | 'combined';
  pathname: string;
  search: string;
  auth?: HostAuth;
  appUrl: (pathAndSearch: string) => string;
  signInUrl?: (pathAndSearch: string) => string;
  siteUrl: (path: string) => string;
}): HostRouteDecision {
  const normalizedPath = normalizePath(pathname);

  if (normalizedPath === '/demo') return { type: 'render', auth: undefined };

  if (normalizedPath === '/login' && role !== 'app' && signInUrl) {
    const path = pathname + search;
    const href = signInUrl(path);
    if (href !== path) return { type: 'redirect', href, reloadDocument: true };
  }

  if (role === 'site') {
    if (isPublicPath(pathname)) return { type: 'render', auth: undefined };
    return {
      type: 'redirect',
      href: appUrl(pathname + search),
      reloadDocument: true,
    };
  }

  if (role === 'app' && isPublicOnlyPath(pathname)) {
    return {
      type: 'redirect',
      href: siteUrl(`${normalizedPath}${search}`),
      reloadDocument: true,
    };
  }

  if (role === 'combined' && (normalizedPath === '/login' || isPublicOnlyPath(pathname))) {
    return { type: 'render', auth: undefined };
  }

  if (!auth) return { type: 'auth' };

  if (role === 'app' && normalizedPath === '/login') {
    return auth.authenticated ? { type: 'redirect', to: '/' } : { type: 'render', auth };
  }

  if (
    auth.authRequired &&
    !auth.authenticated &&
    (role === 'app' || !isPublicPath(pathname) || (normalizedPath === '/' && auth.demo))
  ) {
    if (normalizedPath === '/') return { type: 'redirect', to: '/login' };
    return {
      type: 'redirect',
      to: '/login',
      search: { redirect: `${pathname}${search}` },
    };
  }

  return { type: 'render', auth };
}
