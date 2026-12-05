import { createFileRoute } from '@tanstack/react-router';
import { BuildCoursePage } from '@/features/landing/build-course-page.js';

export const Route = createFileRoute('/docs/local')({
  loader: async ({ abortController }) => {
    const response = await fetch('/docs/first-course.md', { signal: abortController.signal });
    if (!response.ok) throw new Error('Could not load the course guide.');
    return response.text();
  },
  component: () => <BuildCoursePage guide={Route.useLoaderData()} />,
});
