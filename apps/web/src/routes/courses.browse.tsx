import { createFileRoute } from '@tanstack/react-router';
import { CourseCatalog } from '@/features/course/courses-page.js';
import { RouteLoadError } from '../components/route-error.js';
import { PageSkeleton } from '../components/skeletons.js';
import { coursesQueryOptions } from '../features/course/queries.js';

export const Route = createFileRoute('/courses/browse')({
  loader: ({ context }) => context.queryClient.fetchQuery(coursesQueryOptions()),
  pendingComponent: PageSkeleton,
  errorComponent: () => <RouteLoadError message="The course catalog is unavailable." />,
  component: CourseCatalog,
});
