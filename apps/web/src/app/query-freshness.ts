import type { QueryClient } from '@tanstack/react-query';
import { type LearnerChange, onLearnerChanged } from '../api/learner-changes.js';
import { refreshQueries } from '../api/refresh-queries.js';

const dateSensitiveQueries = new Set([
  'course',
  'courses',
  'learn',
  'lesson-review',
  'lesson-run',
  'papers',
  'progress',
  'reviews',
  'session',
  'today',
  'tutoring-memory',
]);

export function trackQueryFreshness(client: QueryClient) {
  const browserDay = () =>
    `${new Date().toDateString()} ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
  let day = browserDay();
  let pendingChanges = false;
  let timer: number;

  function refresh() {
    const currentDay = browserDay();
    const dayChanged = currentDay !== day;
    day = currentDay;
    const changedInAnotherTab = pendingChanges;
    pendingChanges = false;

    if (changedInAnotherTab || dayChanged) {
      void refreshQueries(client, {
        predicate: ({ queryKey: [key] }) =>
          key !== 'exercise' &&
          (changedInAnotherTab || (typeof key === 'string' && dateSensitiveQueries.has(key))),
      });
    }

    window.clearTimeout(timer);
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    timer = window.setTimeout(refreshWhenVisible, midnight.getTime() - Date.now());
  }

  function refreshWhenVisible() {
    if (document.visibilityState === 'visible') refresh();
  }

  function learnerChanged(change?: LearnerChange) {
    if (change === 'account') {
      window.location.reload();
      return;
    }
    pendingChanges = true;
    refreshWhenVisible();
  }

  function restoreFromHistory(event: PageTransitionEvent) {
    if (event.persisted) learnerChanged();
  }

  const unsubscribe = onLearnerChanged(learnerChanged);
  document.addEventListener('visibilitychange', refreshWhenVisible);
  window.addEventListener('focus', refreshWhenVisible);
  window.addEventListener('pageshow', restoreFromHistory);
  refresh();

  return () => {
    unsubscribe();
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', refreshWhenVisible);
    window.removeEventListener('focus', refreshWhenVisible);
    window.removeEventListener('pageshow', restoreFromHistory);
  };
}
