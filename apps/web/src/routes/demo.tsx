import { createFileRoute, redirect } from '@tanstack/react-router';
import { apiFetch } from '@/api/authenticated-fetch.js';
import { RouteLoadError } from '@/components/route-error.js';
import { LearnSkeleton } from '@/components/skeletons.js';
import { authQueryOptions } from '@/features/auth/queries.js';
import { LearnPage } from '@/features/course/learn-page.js';
import { learnQueryOptions } from '@/features/course/queries.js';
import { PUBLIC_PATHS } from '@/features/landing/public-paths.js';
import { setAppShellHint } from '@/lib/app-shell-hint.js';
import { demoUrl, hostRole } from '@/lib/site-origins.js';

export const Route = createFileRoute('/demo')({
  pendingComponent: LearnSkeleton,
  beforeLoad: async ({ context, abortController }) => {
    const destination = demoUrl();
    if (destination) throw redirect({ href: destination, reloadDocument: true, replace: true });
    if (hostRole() === 'site') throw redirect({ to: PUBLIC_PATHS.ai, replace: true });

    const authQuery = authQueryOptions();
    let auth = await context.queryClient.fetchQuery(authQuery);
    if (auth.authenticated) throw redirect({ to: '/', replace: true });
    if (!auth.demo) throw redirect({ to: PUBLIC_PATHS.ai, replace: true });
    if (auth.authRequired) {
      const response = await apiFetch('/api/auth/demo', {
        method: 'POST',
        signal: abortController.signal,
      });
      if (!response.ok) throw new Error('Could not start the demo.');
      await context.queryClient.invalidateQueries({
        queryKey: authQuery.queryKey,
        refetchType: 'none',
      });
      auth = await context.queryClient.fetchQuery(authQuery);
      if (auth.authRequired) throw new Error('Could not restore the guest session.');
    }

    setAppShellHint(true);
    return { auth };
  },
  loader: ({ context }) => context.queryClient.fetchQuery(learnQueryOptions()),
  errorComponent: () => <RouteLoadError message="The demo is unavailable. Please try again." />,
  component: LearnPage,
});
