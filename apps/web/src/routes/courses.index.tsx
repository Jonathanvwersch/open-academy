import { createFileRoute } from '@tanstack/react-router';
import { CoursesPage } from '@/features/course/courses-page.js';
import { PublicCatalogPage } from '@/features/landing/public-catalog-page.js';
import { RouteLoadError } from '../components/route-error.js';
import { PageSkeleton } from '../components/skeletons.js';
import { coursesQueryOptions } from '../features/course/queries.js';
import { hostRole } from '../lib/site-origins.js';

export const Route = createFileRoute('/courses/')({
  validateSearch: (search: Record<string, unknown>): { view?: 'mine' } =>
    search.view === 'mine' ? { view: 'mine' } : {},
  pendingComponent: PageSkeleton,
  loader: ({ context }) => {
    if (hostRole() === 'site') return;
    if (context.auth?.authRequired && !context.auth.authenticated) return;
    return context.queryClient.fetchQuery(coursesQueryOptions());
  },
  errorComponent: () => (
    <RouteLoadError
      message="The course catalogue is unavailable."
      className="text-sm text-destructive"
    />
  ),
  component: CoursesIndexPage,
});

function CoursesIndexPage() {
  const { auth } = Route.useRouteContext();
  if (hostRole() === 'site') return <PublicCatalogPage />;
  return auth?.authRequired && !auth.authenticated ? <PublicCatalogPage /> : <CoursesPage />;
}
