import type {
  LessonRunAnswerPayload,
  LessonRunPayload,
  QuizReviewPayload,
} from '@open-academy/engine/api';
import { useQueryClient } from '@tanstack/react-query';
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { refreshQueries } from '../../api/refresh-queries.js';
import { invalidateLearningProgressQueries } from '../course/queries.js';
import { progressQueryOptions } from '../progress/queries.js';
import { sessionQueryOptions } from '../sessions/queries.js';
import { lessonQueryOptions, lessonReviewQueryOptions, lessonRunQueryKey } from './queries.js';

type LessonRunState = NonNullable<LessonRunPayload['run']>;

export type StableCardHeights = {
  pointId: string;
  prompt: number;
  inputs: number;
};

export function useLessonRunnerActions({
  conceptId,
  activityId,
  sessionId,
  state,
  needsNextProblem,
  startKey,
  practiceMode,
  firstPendingStep,
  finalAnswered,
  pointId,
  problemCardRef,
  problemPromptRef,
  setStableCardHeights,
  setViewingPointId,
  setPracticePointId,
  setWarmupActive,
  setQuizReview,
  setQuizPosition,
  onStepChange,
  onContinue,
}: {
  conceptId: string;
  activityId: string;
  sessionId: string;
  state: LessonRunPayload['run'];
  needsNextProblem: boolean;
  startKey: string;
  practiceMode: boolean;
  firstPendingStep: { pointId: string } | undefined;
  finalAnswered: boolean;
  pointId: string | null | undefined;
  problemCardRef: RefObject<HTMLDivElement | null>;
  problemPromptRef: RefObject<HTMLDivElement | null>;
  setStableCardHeights: Dispatch<SetStateAction<StableCardHeights | null>>;
  setViewingPointId: Dispatch<SetStateAction<string | null>>;
  setPracticePointId: Dispatch<SetStateAction<string | null>>;
  setWarmupActive: Dispatch<SetStateAction<boolean>>;
  setQuizReview: Dispatch<SetStateAction<QuizReviewPayload | null>>;
  setQuizPosition: Dispatch<SetStateAction<{ attemptId: string; index: number } | null>>;
  onStepChange: (step?: string, replace?: boolean) => void;
  onContinue: () => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const starting = useRef('');
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<'submit' | 'next' | 'continue' | null>(null);
  const [error, setError] = useState('');

  const updateState = useCallback(
    async (run: LessonRunState) => {
      const runPrefix = lessonRunQueryKey(conceptId);
      await queryClient.cancelQueries({
        queryKey: runPrefix,
        predicate: (query) => query.state.data !== undefined,
      });
      queryClient.setQueriesData(
        { queryKey: runPrefix },
        (previous: LessonRunPayload | undefined) => (previous ? { ...previous, run } : previous),
      );
      await Promise.all([
        refreshQueries(queryClient, { queryKey: runPrefix }),
        refreshQueries(queryClient, { queryKey: lessonReviewQueryOptions(conceptId).queryKey }),
      ]);
    },
    [conceptId, queryClient],
  );

  useEffect(() => {
    if (
      (!state ||
        needsNextProblem ||
        state.needsProgressSync ||
        (state.status === 'in_progress' && state.halted !== undefined) ||
        (state.status === 'needs_retry' && state.retry?.ready === true)) &&
      starting.current !== startKey
    ) {
      starting.current = startKey;
      setBusy(true);
      void apiFetch(`/api/lessons/${encodeURIComponent(conceptId)}/run`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ activityId, reconcileProgress: state?.needsProgressSync === true }),
      })
        .then(async (response) => {
          const data = (await response.json()) as LessonRunPayload;
          if (!response.ok || !data.run) throw new Error('Could not start this lesson.');
          await updateState(data.run);
          if (state?.needsProgressSync) {
            void invalidateLearningProgressQueries(queryClient);
          }
        })
        .catch(() => setError('Could not start this lesson. Check your connection and try again.'))
        .finally(() => setBusy(false));
    }
  }, [activityId, conceptId, needsNextProblem, queryClient, state, updateState, startKey]);

  const submit = async (answer: unknown, durationMs: number) => {
    const pending = practiceMode ? state?.pendingPracticeProblem : state?.pendingProblem;
    if (!state || !pending) return;
    setBusy(true);
    setBusyAction('submit');
    setError('');
    try {
      const response = await apiFetch(`/api/lessons/${encodeURIComponent(conceptId)}/run/answer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ problemId: pending.id, answer, activityId, durationMs }),
      });
      const data = (await response.json()) as LessonRunAnswerPayload & { error?: string };
      if (!response.ok || !data.state) throw new Error(data.error ?? 'Your answer was not saved.');
      await updateState(data.state);
      if (
        data.xpAwarded ||
        data.state.status !== state.status ||
        data.state.halted !== state.halted
      ) {
        void invalidateLearningProgressQueries(queryClient);
      } else {
        void refreshQueries(queryClient, { queryKey: progressQueryOptions().queryKey });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your answer was not saved.');
    } finally {
      setBusyAction(null);
      setBusy(false);
    }
  };

  const startQuiz = async () => {
    setBusy(true);
    setBusyAction('next');
    setError('');
    setQuizReview(null);
    setWarmupActive(false);
    setPracticePointId(null);
    setViewingPointId(null);
    window.scrollTo({ top: 0 });
    try {
      const response = await apiFetch(`/api/lessons/${encodeURIComponent(conceptId)}/quiz/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ activityId }),
      });
      const data = (await response.json()) as LessonRunPayload & { error?: string };
      if (!response.ok || !data.run) throw new Error(data.error ?? 'Could not start the quiz.');
      await updateState(data.run);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start the quiz.');
    } finally {
      setBusyAction(null);
      setBusy(false);
    }
  };

  const submitQuizResult = async () => {
    const response = await apiFetch(`/api/lessons/${encodeURIComponent(conceptId)}/quiz/submit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ activityId }),
    });
    const data = (await response.json()) as LessonRunPayload & { error?: string };
    if (!response.ok || !data.run) throw new Error(data.error ?? 'Could not submit the quiz.');
    await updateState(data.run);
    await Promise.all([
      refreshQueries(queryClient, { queryKey: sessionQueryOptions(sessionId).queryKey }),
      refreshQueries(queryClient, { queryKey: lessonQueryOptions(conceptId).queryKey }),
      invalidateLearningProgressQueries(queryClient),
    ]);
  };

  const submitLockedQuiz = async () => {
    setBusy(true);
    setBusyAction('submit');
    setError('');
    try {
      await submitQuizResult();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit the quiz.');
    } finally {
      setBusyAction(null);
      setBusy(false);
    }
  };

  const submitQuizAnswer = async (
    itemId: string,
    answer: unknown,
    durationMs: number,
    attemptId: string,
    index: number,
    last: boolean,
  ) => {
    setBusy(true);
    setBusyAction('submit');
    setError('');
    try {
      const response = await apiFetch(`/api/lessons/${encodeURIComponent(conceptId)}/quiz/answer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ itemId, answer, activityId, durationMs }),
      });
      const data = (await response.json()) as {
        run?: LessonRunState;
        error?: string;
      };
      if (!response.ok || !data.run) throw new Error(data.error ?? 'Your answer was not saved.');
      await updateState(data.run);
      if (last) {
        await submitQuizResult();
      } else {
        setQuizPosition({ attemptId, index: index + 1 });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your answer was not saved.');
    } finally {
      setBusyAction(null);
      setBusy(false);
    }
  };

  const startPractice = async (practiceTargetPointId: string, warmup = false) => {
    setWarmupActive(warmup);
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(
        `/api/lessons/${encodeURIComponent(conceptId)}/run/practice`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pointId: practiceTargetPointId, activityId, warmup }),
        },
      );
      const data = (await response.json()) as LessonRunPayload & { error?: string };
      if (!response.ok || !data.run) {
        throw new Error(data.error ?? 'Could not load a practice question.');
      }
      setViewingPointId(practiceTargetPointId);
      setPracticePointId(practiceTargetPointId);
      await updateState(data.run);
      const pointIndex =
        state?.points.findIndex((point) => point.id === practiceTargetPointId) ?? -1;
      if (pointIndex >= 0) onStepChange(String(pointIndex + 1), true);
      window.scrollTo({ top: 0 });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load a practice question.');
    } finally {
      setBusy(false);
    }
  };

  const continueQuizWarmup = () => {
    if (firstPendingStep) {
      void startPractice(firstPendingStep.pointId, true);
    } else {
      void startQuiz();
    }
  };

  const leaveQuizWarmup = () => {
    setWarmupActive(false);
    setPracticePointId(null);
    setViewingPointId(null);
    onStepChange('quiz', true);
    window.scrollTo({ top: 0 });
  };

  const showQuizReview = async (attemptId: string) => {
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(
        `/api/lessons/${encodeURIComponent(conceptId)}/quiz/${encodeURIComponent(attemptId)}/review`,
      );
      const data = (await response.json()) as QuizReviewPayload & { error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not load quiz answers.');
      setQuizReview(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load quiz answers.');
    } finally {
      setBusy(false);
    }
  };

  const next = async () => {
    if (!state) return;
    if (state.status === 'quiz' && !finalAnswered) {
      setBusy(true);
      setBusyAction('continue');
      setError('');
      try {
        await onContinue();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not save lesson progress.');
      } finally {
        setBusyAction(null);
        setBusy(false);
      }
      return;
    }
    if (state.status === 'completed' || (state.status === 'quiz' && finalAnswered)) {
      setBusy(true);
      setBusyAction('continue');
      setError('');
      try {
        await onContinue();
        await invalidateLearningProgressQueries(queryClient);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not save lesson progress.');
      } finally {
        setBusyAction(null);
        setBusy(false);
      }
      return;
    }
    const answeredPointId = state.lastAnsweredProblem?.knowledgePointId;
    const answeredPointIndex = state.points.findIndex((item) => item.id === answeredPointId);
    const answeredPoint = state.points[answeredPointIndex];
    const checkpointDetails =
      answeredPoint?.status === 'passed' && state.currentPointId
        ? {
            xpEarned: answeredPoint.xpEarned,
            pointNumber: answeredPointIndex + 1,
            pointCount: state.points.length,
          }
        : null;
    const heightPointId = pointId ?? state.currentPointId;
    if (heightPointId) {
      const promptHeight = problemPromptRef.current?.getBoundingClientRect().height ?? 0;
      const inputAreaHeight =
        problemCardRef.current
          ?.querySelector('[data-testid="exercise-inputs"]')
          ?.getBoundingClientRect().height ?? 0;
      setStableCardHeights((current) => ({
        pointId: heightPointId,
        prompt: Math.max(current?.pointId === heightPointId ? current.prompt : 0, promptHeight),
        inputs: Math.max(current?.pointId === heightPointId ? current.inputs : 0, inputAreaHeight),
      }));
    }
    setBusy(true);
    setBusyAction('next');
    setError('');
    try {
      const response = await apiFetch(`/api/lessons/${encodeURIComponent(conceptId)}/run`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ activityId }),
      });
      const data = (await response.json()) as LessonRunPayload;
      if (!response.ok || !data.run) throw new Error('Could not load the next problem.');
      await updateState(data.run);
      if (checkpointDetails) {
        window.scrollTo({ top: 0 });
        const freshSession = await queryClient.fetchQuery({
          ...sessionQueryOptions(sessionId),
          staleTime: 0,
        });
        toast.success(`Step ${checkpointDetails.pointNumber} done`, {
          description: `+${checkpointDetails.xpEarned} XP · Today: ${freshSession.xp.today} / ${freshSession.xp.goal} XP`,
        });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the next problem.');
    } finally {
      setBusyAction(null);
      setBusy(false);
    }
  };

  return {
    busy,
    busyAction,
    error,
    setError,
    submit,
    startQuiz,
    submitLockedQuiz,
    submitQuizAnswer,
    startPractice,
    continueQuizWarmup,
    leaveQuizWarmup,
    showQuizReview,
    next,
  };
}
