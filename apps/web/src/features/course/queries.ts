import type {
  CourseCatalogPayload,
  CourseDetailPayload,
  LearnPayload,
} from '@open-academy/engine/api';
import { type QueryClient, queryOptions } from '@tanstack/react-query';
import { getJson, timeSensitiveRefetchInterval } from '../../api/query-client.js';
import { refreshQueries } from '../../api/refresh-queries.js';
import { authQueryOptions } from '../auth/queries.js';
import { papersQueryOptions } from '../papers/queries.js';
import { progressQueryOptions } from '../progress/queries.js';
import { reviewsQueryOptions } from '../reviews/queries.js';
import { sessionQueryKeyRoot, todayQueryOptions } from '../sessions/queries.js';

export const learnQueryOptions = () =>
  queryOptions({
    queryKey: ['learn'] as const,
    queryFn: ({ signal }) => getJson<LearnPayload>('/api/learn', 'Could not load Learn', signal),
    refetchInterval: (query) =>
      timeSensitiveRefetchInterval(query.state.data?.today?.reviewsPaused !== undefined),
  });

export const courseQueryKeyRoot = ['course'] as const;
export const coursesQueryKeyRoot = ['courses'] as const;

export const coursesQueryOptions = () =>
  queryOptions({
    queryKey: coursesQueryKeyRoot,
    queryFn: ({ signal }) =>
      getJson<CourseCatalogPayload>('/api/courses', 'Could not load Courses', signal),
  });

export const courseDetailQueryOptions = (courseId: string) =>
  queryOptions({
    queryKey: ['course', courseId] as const,
    queryFn: ({ signal }) =>
      getJson<CourseDetailPayload>(
        `/api/courses/${encodeURIComponent(courseId)}`,
        'Could not load Course',
        signal,
      ),
  });

export function invalidateStudyPlanQueries(queryClient: QueryClient) {
  return Promise.all([
    refreshQueries(queryClient, { queryKey: learnQueryOptions().queryKey }),
    refreshQueries(queryClient, { queryKey: todayQueryOptions().queryKey }),
  ]);
}

export function invalidateSessionPlanQueries(queryClient: QueryClient) {
  return Promise.all([
    invalidateStudyPlanQueries(queryClient),
    refreshQueries(queryClient, { queryKey: sessionQueryKeyRoot }),
  ]);
}

export function invalidateLearningProgressQueries(queryClient: QueryClient) {
  const auth = authQueryOptions();
  const me = queryClient.getQueryData(auth.queryKey);
  return Promise.all([
    me?.googleSignIn && me.demo && !me.firstCompletedLessonId
      ? refreshQueries(queryClient, { queryKey: auth.queryKey })
      : undefined,
    invalidateStudyPlanQueries(queryClient),
    refreshQueries(queryClient, { queryKey: courseQueryKeyRoot }),
    refreshQueries(queryClient, { queryKey: coursesQueryKeyRoot }),
    refreshQueries(queryClient, { queryKey: reviewsQueryOptions().queryKey }),
    refreshQueries(queryClient, { queryKey: progressQueryOptions().queryKey }),
  ]);
}

export function invalidateCourseStudyQueries(queryClient: QueryClient) {
  return Promise.all([
    invalidateLearningProgressQueries(queryClient),
    refreshQueries(queryClient, {
      predicate: ({ queryKey: [root] }) =>
        root === 'lesson-run' || root === 'lesson-review' || root === sessionQueryKeyRoot[0],
    }),
    refreshQueries(queryClient, { queryKey: papersQueryOptions().queryKey }),
  ]);
}
