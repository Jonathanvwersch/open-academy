import { createFileRoute, redirect } from '@tanstack/react-router';
import { CoursesPage } from '@/features/course/courses-page.js';
import { PublicCatalogPage } from '@/features/landing/public-catalog-page.js';
import { RouteLoadError } from '../components/route-error.js';
import { PageSkeleton } from '../components/skeletons.js';
import { coursesQueryOptions } from '../features/course/queries.js';
import { hostRole } from '../lib/site-origins.js';

export const Route = createFileRoute('/courses/')({
  validateSearch: (search: Record<string, unknown>): { view?: 'mine' | 'all'; item?: string } => ({
    ...(search.view === 'all' || search.view === 'mine' ? { view: search.view } : {}),
    ...(typeof search.item === 'string' &&
    /^[a-zA-Z0-9-]+$/.test(search.item) &&
    search.view !== 'all'
      ? { item: search.item }
      : {}),
  }),
  pendingComponent: PageSkeleton,
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ context, deps }) => {
    if (hostRole() === 'site') return;
    if (context.auth?.authRequired && !context.auth.authenticated) return;
    if (deps.view === 'all') throw redirect({ to: '/courses/browse' });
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
