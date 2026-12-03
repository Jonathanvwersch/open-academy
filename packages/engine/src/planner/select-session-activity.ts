import type { SessionActivity } from '../api/sessions.js';

type Candidate = Pick<SessionActivity, 'kind' | 'status' | 'conceptId' | 'exerciseIds'> & {
  progress: unknown;
};

const progressOf = (item: Candidate) => item.progress as SessionActivity['progress'] | null;

export const uncontinuedLesson = (item: Candidate) =>
  item.kind === 'learn' &&
  item.status === 'completed' &&
  Boolean(item.conceptId) &&
  !progressOf(item)?.quizContinued;

const completedFinal = (item: Candidate) => {
  const progress = progressOf(item);
  return (
    item.kind === 'learn' &&
    (item.status === 'completed' || item.status === 'in_progress') &&
    progress?.lessonRunnerContinued &&
    !progress.finalQuestionContinued &&
    (progress.completedExerciseIds ?? []).some((id) => item.exerciseIds.includes(id))
  );
};

export function selectSessionActivity<T extends Candidate>(
  activities: T[],
  lessonStatus: (conceptId: string) => string | undefined,
) {
  const lesson = activities.find((item) => {
    if (!uncontinuedLesson(item) || !item.conceptId) return false;
    const runStatus = lessonStatus(item.conceptId);
    return (
      runStatus === 'completed' ||
      (runStatus === 'quiz' &&
        (progressOf(item)?.finalQuestionContinued || item.exerciseIds.length === 0))
    );
  });
  const final = activities.find(completedFinal);
  const active =
    activities.find((item) => item.status === 'in_progress') ??
    activities.find((item) => item.status === 'planned');
  const selected = lesson ?? final ?? active;
  return { selected, final, active, lesson };
}
