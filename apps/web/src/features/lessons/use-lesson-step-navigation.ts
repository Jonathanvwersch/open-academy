import type { LessonPayload, LessonRunPayload } from '@open-academy/engine/api';
import { useEffect, useRef, useState } from 'react';

type LessonRunState = NonNullable<LessonRunPayload['run']>;
type KnowledgePoint = NonNullable<LessonPayload['knowledge_points']>[number];

export function useLessonStepNavigation({
  state,
  lesson,
  currentStepId,
  currentStepIndex,
  point,
  reviewRequired,
  finalAnswered,
  step,
  onStepChange,
}: {
  state: LessonRunPayload['run'];
  lesson: LessonPayload | null;
  currentStepId: string | null | undefined;
  currentStepIndex: number;
  point: KnowledgePoint | LessonRunState['currentPoint'];
  reviewRequired: LessonRunState['quiz']['reviewRequired'];
  finalAnswered: boolean;
  step?: string;
  onStepChange: (step?: string, replace?: boolean) => void;
}) {
  const [viewingPointId, setViewingPointId] = useState<string | null>(null);
  const [viewingStage, setViewingStage] = useState<'explain' | 'quiz' | null>(null);
  const [practicePointId, setPracticePointId] = useState<string | null>(null);
  const [warmupActive, setWarmupActive] = useState(false);
  const seededPendingPracticeProblemId = useRef<string | null>(null);
  const previousStepId = useRef(currentStepId);

  const viewingPointIndex = viewingPointId
    ? (state?.points.findIndex((item) => item.id === viewingPointId) ?? -1)
    : -1;
  const viewingPoint = viewingPointId
    ? lesson?.knowledge_points?.find((item) => item.id === viewingPointId)
    : undefined;
  const viewingPastStep = Boolean(viewingPointId && viewingPointId !== currentStepId);
  const practiceMode = Boolean(viewingPointId && viewingPointId === practicePointId);
  const practiceProblem =
    state?.pendingPracticeProblem ??
    (state?.lastAnsweredProblem?.practiceOnly ? state.lastAnsweredProblem : undefined);
  const pendingPracticeProblemId = state?.pendingPracticeProblem?.id;
  const pendingPracticePointId = state?.pendingPracticeProblem?.knowledgePointId;
  const pendingPracticeIsWarmup = Boolean(
    state?.quiz.last &&
      !state.quiz.last.passed &&
      reviewRequired.some((review) => review.pointId === pendingPracticePointId),
  );
  const warmupReview = reviewRequired.find((review) => review.pointId === practicePointId);
  const warmupMode = Boolean(
    warmupActive &&
      state?.quiz.last &&
      !state.quiz.last.passed &&
      !state.quiz.current &&
      practiceMode &&
      warmupReview,
  );
  const displayedPoint = viewingPastStep ? viewingPoint : point;

  useEffect(() => {
    if (!state || !lesson) return;
    const fallback =
      currentStepIndex >= 0
        ? String(currentStepIndex + 1)
        : state.quiz.current || finalAnswered || state.status === 'completed'
          ? 'quiz'
          : state.status === 'quiz'
            ? 'explain'
            : undefined;
    if (previousStepId.current !== currentStepId) {
      previousStepId.current = currentStepId;
      if (!practicePointId) {
        setViewingPointId(null);
        setViewingStage(null);
        onStepChange(fallback, true);
        return;
      }
    }
    if (step === undefined) {
      setViewingPointId(null);
      setViewingStage(null);
      if (practicePointId && !state.pendingPracticeProblem) {
        setPracticePointId(null);
        setWarmupActive(false);
      }
      return;
    }
    if (step === 'explain' || step === 'quiz') {
      const available =
        Boolean(lesson.final) &&
        (step === 'explain'
          ? !state.quiz.current && !finalAnswered && state.status === 'quiz'
          : Boolean(state.quiz.current) || finalAnswered || state.status === 'completed');
      if (!available) {
        onStepChange(fallback, true);
        setViewingPointId(null);
        setViewingStage(null);
        return;
      }
      setViewingPointId(null);
      setViewingStage(step);
      return;
    }
    if (state.quiz.current) {
      onStepChange('quiz', true);
      setViewingPointId(null);
      setViewingStage('quiz');
      return;
    }
    const index = Number(step) - 1;
    const point = Number.isInteger(index) ? state.points[index] : undefined;
    const isPendingPracticePoint = point?.id === state.pendingPracticeProblem?.knowledgePointId;
    const isSelectedPracticePoint = point?.id === practicePointId;
    if (
      !point ||
      (point.status !== 'passed' &&
        point.id !== currentStepId &&
        !isPendingPracticePoint &&
        !isSelectedPracticePoint)
    ) {
      onStepChange(fallback, true);
      setViewingPointId(null);
      setViewingStage(null);
      return;
    }
    if (isSelectedPracticePoint) {
      setViewingPointId(point.id);
      setViewingStage(null);
      return;
    }
    if (practicePointId) {
      setPracticePointId(null);
      setWarmupActive(false);
    } else if (isPendingPracticePoint) {
      setPracticePointId(point.id);
      setWarmupActive(pendingPracticeIsWarmup);
    }
    setViewingStage(null);
    setViewingPointId(isPendingPracticePoint || point.id !== currentStepId ? point.id : null);
  }, [
    currentStepId,
    currentStepIndex,
    finalAnswered,
    lesson,
    onStepChange,
    pendingPracticeIsWarmup,
    practicePointId,
    state,
    step,
  ]);

  useEffect(() => {
    if (
      !pendingPracticeProblemId ||
      seededPendingPracticeProblemId.current === pendingPracticeProblemId
    ) {
      return;
    }
    seededPendingPracticeProblemId.current = pendingPracticeProblemId;
    const pointIndex =
      state?.points.findIndex((point) => point.id === pendingPracticePointId) ?? -1;
    if (pointIndex < 0) return;
    const pendingPracticeStep = String(pointIndex + 1);
    if (step === undefined && !pendingPracticeIsWarmup) {
      onStepChange(pendingPracticeStep, true);
    }
  }, [
    onStepChange,
    pendingPracticeIsWarmup,
    pendingPracticePointId,
    pendingPracticeProblemId,
    state?.points,
    step,
  ]);

  const viewStep = (stepId: string) => {
    if (!state) return;
    const nextViewingPointId = stepId === currentStepId ? null : stepId;
    if (viewingPointId !== nextViewingPointId) window.scrollTo({ top: 0 });
    setViewingPointId(nextViewingPointId);
    setViewingStage(null);
    onStepChange(String(state.points.findIndex((item) => item.id === stepId) + 1));
  };

  const returnToCurrentStep = () => {
    setViewingPointId(null);
    setViewingStage(null);
    window.scrollTo({ top: 0 });
    onStepChange(currentStepIndex >= 0 ? String(currentStepIndex + 1) : undefined);
  };

  const viewStage = (stage: 'explain' | 'quiz') => {
    setViewingPointId(null);
    setViewingStage(stage);
    onStepChange(stage);
    window.scrollTo({ top: 0 });
  };

  return {
    viewingPointId,
    setViewingPointId,
    viewingStage,
    practicePointId,
    setPracticePointId,
    setWarmupActive,
    viewingPointIndex,
    viewingPastStep,
    practiceMode,
    practiceProblem,
    warmupMode,
    displayedPoint,
    viewStep,
    returnToCurrentStep,
    viewStage,
  };
}
