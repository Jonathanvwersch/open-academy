import type {
  CourseCatalogPayload,
  CourseDetailPayload,
  LearnPayload,
} from '@open-academy/engine/api';
import { type QueryClient, queryOptions } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
import { studyMapQueryOptions } from '../map/queries.js';
import { papersQueryOptions } from '../papers/queries.js';
import { progressQueryOptions } from '../progress/queries.js';
import { reviewsQueryOptions } from '../reviews/queries.js';
import { sessionQueryKeyRoot, todayQueryOptions } from '../sessions/queries.js';

export const learnQueryOptions = () =>
  queryOptions({
    queryKey: ['learn'] as const,
    queryFn: () => getJson<LearnPayload>('/api/learn', 'Could not load Learn'),
  });

export const courseQueryKeyRoot = ['course'] as const;
export const coursesQueryKeyRoot = ['courses'] as const;

export const coursesQueryOptions = () =>
  queryOptions({
    queryKey: coursesQueryKeyRoot,
    queryFn: () => getJson<CourseCatalogPayload>('/api/courses', 'Could not load Courses'),
  });

export const courseDetailQueryOptions = (courseId: string) =>
  queryOptions({
    queryKey: ['course', courseId] as const,
    queryFn: () =>
      getJson<CourseDetailPayload>(
        `/api/courses/${encodeURIComponent(courseId)}`,
        'Could not load Course',
      ),
  });

export function invalidateStudyPlanQueries(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: learnQueryOptions().queryKey }),
    queryClient.invalidateQueries({ queryKey: todayQueryOptions().queryKey }),
    queryClient.invalidateQueries({ queryKey: studyMapQueryOptions().queryKey }),
  ]);
}

export function invalidateSessionPlanQueries(queryClient: QueryClient) {
  return Promise.all([
    invalidateStudyPlanQueries(queryClient),
    queryClient.invalidateQueries({ queryKey: sessionQueryKeyRoot }),
  ]);
}

export function invalidateLearningProgressQueries(queryClient: QueryClient) {
  return Promise.all([
    invalidateStudyPlanQueries(queryClient),
    queryClient.invalidateQueries({ queryKey: courseQueryKeyRoot }),
    queryClient.invalidateQueries({ queryKey: coursesQueryKeyRoot }),
    queryClient.invalidateQueries({ queryKey: reviewsQueryOptions().queryKey }),
    queryClient.invalidateQueries({ queryKey: progressQueryOptions().queryKey }),
  ]);
}

export function invalidateCourseStudyQueries(queryClient: QueryClient) {
  return Promise.all([
    invalidateLearningProgressQueries(queryClient),
    queryClient.invalidateQueries({ queryKey: papersQueryOptions().queryKey }),
  ]);
}
