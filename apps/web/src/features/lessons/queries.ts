import type {
  LessonPayload,
  LessonReviewPayload,
  LessonRunPayload,
} from '@open-academy/engine/api';
import { queryOptions } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
export const lessonQueryOptions = (conceptId: string | null) =>
  queryOptions({
    queryKey: ['lesson', conceptId] as const,
    queryFn: ({ signal }) =>
      conceptId
        ? getJson<LessonPayload>(
            `/api/lessons/${encodeURIComponent(conceptId)}`,
            'Lesson not found',
            signal,
          )
        : Promise.resolve(null),
  });

export const lessonReviewQueryOptions = (conceptId: string) =>
  queryOptions({
    queryKey: ['lesson-review', conceptId] as const,
    queryFn: ({ signal }) =>
      getJson<LessonReviewPayload>(
        `/api/lessons/${encodeURIComponent(conceptId)}/review`,
        'Lesson not found',
        signal,
      ),
  });

export const lessonRunQueryKey = (conceptId: string | null) => ['lesson-run', conceptId] as const;

export const lessonRunQueryOptions = (conceptId: string | null, activityId?: string) =>
  queryOptions({
    queryKey: [...lessonRunQueryKey(conceptId), ...(activityId ? [activityId] : [])] as const,
    queryFn: ({ signal }) =>
      conceptId
        ? getJson<LessonRunPayload>(
            `/api/lessons/${encodeURIComponent(conceptId)}/run${activityId ? `?activityId=${encodeURIComponent(activityId)}` : ''}`,
            'Lesson progress unavailable',
            signal,
          )
        : Promise.resolve({ run: null, course: null }),
  });
