import { createFileRoute } from '@tanstack/react-router';
import { DocsIndex } from '@/features/landing/docs-pages.js';
export const Route = createFileRoute('/docs/')({ component: DocsIndex });
