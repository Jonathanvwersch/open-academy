import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/ai/demo')({
  beforeLoad: () => {
    throw redirect({ to: '/demo', replace: true });
  },
});
