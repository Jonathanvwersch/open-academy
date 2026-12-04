import { createFileRoute } from '@tanstack/react-router';
import { AiAcademyPage } from '@/features/landing/ai-academy-page.js';

export const Route = createFileRoute('/ai/')({
  component: AiAcademyPage,
});
