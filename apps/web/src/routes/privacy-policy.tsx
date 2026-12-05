import { createFileRoute } from '@tanstack/react-router';
import { PrivacyPage } from '@/features/landing/privacy-page.js';
export const Route = createFileRoute('/privacy-policy')({ component: PrivacyPage });
