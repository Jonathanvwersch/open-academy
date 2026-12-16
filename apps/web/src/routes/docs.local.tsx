import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/docs/local')({
  beforeLoad: () => {
    throw redirect({ to: '/docs', hash: 'build', replace: true });
  },
});
