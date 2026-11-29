import type { LessonPayload, LessonRunPayload } from '@open-academy/engine/api';
import { useEffect } from 'react';
import { useTutorSidebar } from '../tutor/tutor-sidebar.js';
import { problemLabel } from './lesson-problem-card.js';

type LessonRunState = NonNullable<LessonRunPayload['run']>;
type LessonProblem =
  | NonNullable<LessonRunState['pendingProblem']>
  | NonNullable<LessonRunState['lastAnsweredProblem']>;
type QuizItem = NonNullable<LessonRunState['quiz']['current']>['items'][number];

export function useLessonTutorContext({
  conceptId,
  activityId,
  title,
  tutorEnabled,
  state,
  lesson,
  currentStepId,
  currentStepIndex,
  viewingPastStep,
  viewingStage,
  viewingPointId,
  viewingPointIndex,
  practiceMode,
  practiceProblem,
  contextProblem,
  currentQuizItem,
  finalAnswered,
}: {
  conceptId: string;
  activityId: string;
  title: string;
  tutorEnabled: boolean;
  state: LessonRunPayload['run'];
  lesson: LessonPayload | null;
  currentStepId: string | null | undefined;
  currentStepIndex: number;
  viewingPastStep: boolean;
  viewingStage: 'explain' | 'quiz' | null;
  viewingPointId: string | null;
  viewingPointIndex: number;
  practiceMode: boolean;
  practiceProblem: LessonProblem | undefined;
  contextProblem: LessonProblem | undefined;
  currentQuizItem: QuizItem | undefined;
  finalAnswered: boolean;
}) {
  const tutorSidebar = useTutorSidebar();
  const pageLabel =
    state && currentStepIndex >= 0
      ? `${title} · step ${currentStepIndex + 1} of ${state.points.length}`
      : title;
  const tutorLessonStage = viewingPastStep
    ? 'step'
    : (viewingStage ??
      (state?.quiz.current
        ? 'quiz'
        : currentStepId
          ? 'step'
          : finalAnswered || state?.status === 'completed'
            ? 'quiz'
            : 'explain'));
  const tutorContextProblem =
    tutorLessonStage === 'step'
      ? practiceMode
        ? practiceProblem
        : viewingPastStep
          ? undefined
          : contextProblem
      : undefined;
  const tutorContextQuestionLabel = tutorContextProblem
    ? problemLabel(tutorContextProblem)
    : undefined;
  const tutorContextPointId =
    tutorLessonStage === 'step' ? (viewingPastStep ? viewingPointId : currentStepId) : undefined;
  const tutorStageExerciseId =
    tutorLessonStage === 'explain'
      ? lesson?.final
      : tutorLessonStage === 'quiz'
        ? currentQuizItem?.exercise?.id
        : tutorContextProblem?.exerciseId;
  const tutorContextPageLabel =
    tutorLessonStage === 'explain'
      ? `${title} · Explain it`
      : tutorLessonStage === 'quiz'
        ? `${title} · Quiz`
        : viewingPastStep && state && viewingPointIndex >= 0
          ? `${title} · step ${viewingPointIndex + 1} of ${state.points.length}`
          : pageLabel;

  useEffect(() => {
    tutorSidebar.setContext({
      conceptId,
      conceptTitle: title,
      activityId,
      exerciseId: tutorStageExerciseId,
      questionLabel:
        tutorLessonStage === 'explain'
          ? 'Explain it'
          : tutorLessonStage === 'quiz'
            ? 'Quiz'
            : tutorContextQuestionLabel,
      lessonStage: tutorLessonStage,
      lessonProblemId: tutorContextProblem?.id,
      page: 'session',
      knowledgePointId: tutorContextPointId ?? undefined,
      pageLabel: tutorContextPageLabel,
      allowed: !state?.quiz.current,
      enabled: tutorEnabled,
    });
    return () => tutorSidebar.clearContext();
  }, [
    activityId,
    conceptId,
    tutorContextProblem?.id,
    tutorContextPageLabel,
    tutorContextPointId,
    tutorContextQuestionLabel,
    tutorLessonStage,
    tutorStageExerciseId,
    state?.quiz.current,
    title,
    tutorEnabled,
    tutorSidebar,
  ]);

  return tutorLessonStage;
}
