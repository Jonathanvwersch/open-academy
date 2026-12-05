import { createFileRoute } from '@tanstack/react-router';
import { LessonReviewPage } from '@/features/lessons/lesson-review-page.js';
import { RouteLoadError } from '../components/route-error.js';
import { LessonReviewSkeleton } from '../components/skeletons.js';
import { exerciseQueryOptions } from '../features/exercises/queries.js';
import { lessonReviewQueryOptions } from '../features/lessons/queries.js';

export const Route = createFileRoute('/lessons/$conceptId')({
  pendingComponent: LessonReviewSkeleton,
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search.returnCourse === 'string' ? { returnCourse: search.returnCourse } : {}),
    ...(typeof search.from === 'string' ? { from: search.from } : {}),
    ...(typeof search.step === 'string' ? { step: search.step } : {}),
  }),
  loader: async ({ context, params }) => {
    const payload = await context.queryClient.fetchQuery(
      lessonReviewQueryOptions(params.conceptId),
    );
    for (const [id, exercise] of Object.entries(payload.checks)) {
      context.queryClient.setQueryData(exerciseQueryOptions(id).queryKey, exercise);
    }
    await Promise.all(
      payload.lesson.blocks.flatMap((block) =>
        block.kind === 'check' &&
        block.exercise &&
        (!payload.lesson.knowledge_points?.length || block.exercise === payload.lesson.final) &&
        !payload.checks[block.exercise]
          ? [context.queryClient.ensureQueryData(exerciseQueryOptions(block.exercise))]
          : [],
      ),
    );
  },
  errorComponent: () => (
    <RouteLoadError
      message="This lesson could not be loaded."
      className="text-sm text-destructive"
    />
  ),
  remountDeps: ({ params }) => params,
  component: LessonReviewPage,
});
