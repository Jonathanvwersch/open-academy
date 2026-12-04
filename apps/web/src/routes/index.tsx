import { createFileRoute } from '@tanstack/react-router';
import { LearnPage } from '@/features/course/learn-page.js';
import { OpenAcademyPage } from '@/features/landing/open-academy-page.js';
import { RouteLoadError } from '../components/route-error.js';
import { LearnSkeleton } from '../components/skeletons.js';
import { learnQueryOptions } from '../features/course/queries.js';
import { hostRole } from '../lib/site-origins.js';

export const Route = createFileRoute('/')({
  pendingComponent: LearnSkeleton,
  loader: async ({ context }) => {
    if (hostRole() === 'site') return;
    if (context.auth?.authRequired && !context.auth.authenticated) return;
    await context.queryClient.fetchQuery(learnQueryOptions());
  },
  errorComponent: () => (
    <RouteLoadError
      message="Your learning plan is unavailable."
      className="text-sm text-destructive"
    />
  ),
  component: IndexPage,
});

function IndexPage() {
  const { auth } = Route.useRouteContext();
  if (hostRole() === 'site') return <OpenAcademyPage />;
  return auth?.authRequired && !auth.authenticated ? <OpenAcademyPage /> : <LearnPage />;
}
