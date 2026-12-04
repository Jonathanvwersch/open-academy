import { createFileRoute, redirect } from '@tanstack/react-router';
import { authQueryOptions } from '@/features/auth/queries.js';
import { PUBLIC_PATHS } from '@/features/landing/public-paths.js';
import { demoUrl, hostRole } from '@/lib/site-origins.js';

export const Route = createFileRoute('/ai/demo')({
  beforeLoad: async ({ context }) => {
    const guestOrigin = demoUrl();
    if (guestOrigin) {
      throw redirect({
        href: guestOrigin,
        reloadDocument: true,
        replace: true,
      });
    }

    if (hostRole() === 'combined') {
      const auth = await context.queryClient.ensureQueryData(authQueryOptions());
      if (auth.demo) throw redirect({ to: '/', replace: true });
    }

    throw redirect({ to: PUBLIC_PATHS.ai, replace: true });
  },
});
