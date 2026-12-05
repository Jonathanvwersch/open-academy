import { createFileRoute, redirect } from '@tanstack/react-router';
export const Route = createFileRoute('/docs/connect')({
  beforeLoad: () => {
    throw redirect({ to: '/docs', hash: 'study', replace: true });
  },
});
