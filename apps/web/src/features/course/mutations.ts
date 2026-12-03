import type { CourseCatalogPayload, CourseDetailPayload } from '@open-academy/engine/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiFetch } from '../../api/authenticated-fetch.js';
import {
  courseDetailQueryOptions,
  coursesQueryKeyRoot,
  coursesQueryOptions,
  invalidateCourseStudyQueries,
} from './queries.js';

type EnrollmentStatus = 'active' | 'paused';
type CatalogCourseStatus = CourseCatalogPayload['subjects'][number]['courses'][number]['status'];

function updateCatalogStatus(
  catalog: CourseCatalogPayload | undefined,
  courseId: string,
  status: CatalogCourseStatus,
) {
  if (!catalog) return catalog;
  return {
    ...catalog,
    subjects: catalog.subjects.map((subject) => ({
      ...subject,
      courses: subject.courses.map((course) =>
        course.id === courseId ? { ...course, status } : course,
      ),
    })),
  };
}

function activeCourseCount(catalog: CourseCatalogPayload | undefined) {
  return (
    catalog?.subjects.reduce(
      (total, subject) =>
        total + subject.courses.filter((course) => course.status === 'active').length,
      0,
    ) ?? 0
  );
}

function useOptimisticCourseStatus(
  courseId: string,
  courseTitle: string,
  request: (status: EnrollmentStatus) => Promise<void>,
) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: request,
    onMutate: async (status: EnrollmentStatus) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: coursesQueryKeyRoot }),
        queryClient.cancelQueries({ queryKey: courseDetailQueryOptions(courseId).queryKey }),
      ]);
      const previousCatalog = queryClient.getQueryData<CourseCatalogPayload>(coursesQueryKeyRoot);
      const previousDetail = queryClient.getQueryData<CourseDetailPayload>(
        courseDetailQueryOptions(courseId).queryKey,
      );
      const previousStatus = previousCatalog?.subjects
        .flatMap((subject) => subject.courses)
        .find((course) => course.id === courseId)?.status;
      queryClient.setQueryData(
        coursesQueryKeyRoot,
        updateCatalogStatus(previousCatalog, courseId, status),
      );
      queryClient.setQueryData<CourseDetailPayload>(
        courseDetailQueryOptions(courseId).queryKey,
        (current) => (current ? { ...current, status } : current),
      );
      return {
        previousStatus,
        previousDetail,
      };
    },
    onError: (_error, _status, context) => {
      const previousStatus = context?.previousStatus;
      if (previousStatus) {
        queryClient.setQueryData<CourseCatalogPayload>(coursesQueryKeyRoot, (current) =>
          updateCatalogStatus(current, courseId, previousStatus),
        );
      }
      if (context?.previousDetail) {
        queryClient.setQueryData(
          courseDetailQueryOptions(courseId).queryKey,
          context.previousDetail,
        );
      }
      toast.error(`Couldn't update ${courseTitle}`);
    },
    onSuccess: async (_data, status) => {
      if (status === 'paused') {
        toast('Removed from My courses', {
          action: {
            label: 'Undo',
            onClick: () => mutation.mutate('active'),
          },
        });
      } else {
        // A learner can enroll from a direct course link before visiting the catalog.
        const catalog = await queryClient
          .ensureQueryData(coursesQueryOptions())
          .catch(() => undefined);
        if (activeCourseCount(catalog) >= 4) {
          toast('Added. Each course will move more slowly with 4 or more.');
        }
      }
    },
    onSettled: () => {
      void invalidateCourseStudyQueries(queryClient);
    },
  });

  return mutation;
}

export function useCourseEnrollment(courseId: string, courseTitle: string) {
  return useOptimisticCourseStatus(courseId, courseTitle, async (status) => {
    const response = await apiFetch(`/api/courses/${encodeURIComponent(courseId)}/enrollment`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) throw new Error('Could not update this course');
  });
}

export function useStartCourse(courseId: string, courseTitle: string) {
  return useOptimisticCourseStatus(courseId, courseTitle, async () => {
    const response = await apiFetch(`/api/courses/${encodeURIComponent(courseId)}/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ method: 'beginning' }),
    });
    if (!response.ok) throw new Error('Could not start this course');
  });
}
