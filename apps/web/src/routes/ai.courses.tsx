import { createFileRoute } from '@tanstack/react-router';
import { PublicCoursesPage } from '@/features/landing/public-courses-page.js';

export const Route = createFileRoute('/ai/courses')({
  component: PublicCoursesPage,
});
