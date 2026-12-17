import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { Analytics } from '@vercel/analytics/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { trackQueryFreshness } from './app/query-freshness.js';
import { RouteLoadError } from './components/route-error.js';
import { PageSkeleton } from './components/skeletons.js';
import { routeTree } from './routeTree.gen.js';
import 'katex/contrib/copy-tex';
import './app/styles.css';

function DefaultRouteError() {
  return (
    <RouteLoadError
      message="This page couldn't load."
      className="text-sm text-red-700"
      role="alert"
    />
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
    },
  },
});
const stopQueryFreshness = trackQueryFreshness(queryClient);
import.meta.hot?.dispose(stopQueryFreshness);

if (import.meta.env.DEV && import.meta.env.VITE_E2E === '1') {
  Object.assign(window, { __academyQueryClient: queryClient });
}
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  defaultPendingMs: 150,
  // Reveal ready content immediately instead of holding it behind a minimum loading duration.
  defaultPendingMinMs: 0,
  defaultPendingComponent: PageSkeleton,
  defaultErrorComponent: DefaultRouteError,
  notFoundMode: 'root',
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

const documentRoot = document.documentElement;
window.addEventListener(
  'keydown',
  (event) => {
    if (
      !documentRoot.hasAttribute('data-keyboard') &&
      !['Alt', 'Control', 'Meta', 'Shift'].includes(event.key)
    ) {
      documentRoot.setAttribute('data-keyboard', '');
    }
  },
  true,
);
const usePointerMotion = () => {
  if (documentRoot.hasAttribute('data-keyboard')) documentRoot.removeAttribute('data-keyboard');
};
window.addEventListener('pointerdown', usePointerMotion, true);
window.addEventListener('pointermove', usePointerMotion, { capture: true, passive: true });

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Analytics />
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
