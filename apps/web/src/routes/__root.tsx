import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, redirect } from '@tanstack/react-router';
import { RootLayout, RootPending } from '@/app/app-shell.js';
import { appUrl, hostRole, signInUrl, siteUrl } from '@/lib/site-origins.js';
import { PageLoadError, PageNotFound } from '../components/route-error.js';
import { authQueryOptions } from '../features/auth/queries.js';
import { resolveHostRoute } from '../features/landing/host-routing.js';
import { setAppShellHint } from '../lib/app-shell-hint.js';

interface RouterContext {
  queryClient: QueryClient;
}
export const Route = createRootRouteWithContext<RouterContext>()({
  pendingComponent: RootPending,
  errorComponent: PageLoadError,
  notFoundComponent: PageNotFound,
  beforeLoad: async ({ context, location, matches }) => {
    // Let the router show an unmatched URL even if the learner API is unavailable.
    if (matches.some((match) => match._notFound)) return { auth: undefined };
    const routeInput = {
      role: hostRole(),
      pathname: location.pathname,
      search: location.searchStr,
      appUrl,
      signInUrl,
      siteUrl,
    };
    let decision = resolveHostRoute(routeInput);
    if (decision.type === 'auth') {
      const auth = await context.queryClient.fetchQuery(authQueryOptions());
      setAppShellHint(!auth.authRequired || auth.authenticated);
      decision = resolveHostRoute({ ...routeInput, auth });
    }
    if (decision.type === 'redirect' && 'href' in decision) {
      throw redirect({ href: decision.href, reloadDocument: true });
    }
    if (decision.type === 'redirect') {
      throw redirect({
        to: decision.to,
        ...(decision.search ? { search: decision.search } : {}),
      });
    }
    if (decision.type === 'auth')
      throw new Error('Host route did not resolve after authentication');
    return { auth: decision.auth };
  },
  component: RootLayout,
});
