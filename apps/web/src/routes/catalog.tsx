import { createFileRoute } from '@tanstack/react-router';
import { PublicCatalogPage } from '@/features/landing/public-catalog-page.js';

export const Route = createFileRoute('/catalog')({
  component: PublicCatalogPage,
});
