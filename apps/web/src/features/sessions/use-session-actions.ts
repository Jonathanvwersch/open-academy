import type {
  AttemptResponse,
  LessonPayload,
  SessionActivity,
  SessionPayload,
} from '@open-academy/engine/api';
import type { QueryClient } from '@tanstack/react-query';
import type { UseNavigateResult } from '@tanstack/react-router';
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import {
  invalidateLearningProgressQueries,
  invalidateStudyPlanQueries,
  learnQueryOptions,
} from '../course/queries.js';
import { progressQueryOptions } from '../progress/queries.js';
import { quizQueryKeyRoot } from '../quizzes/queries.js';
import { reviewsQueryOptions } from '../reviews/queries.js';
import { sessionQueryKeyRoot, sessionQueryOptions } from './queries.js';

export type SessionAttemptResult = AttemptResponse & { exerciseId: string; durationMs?: number };

export type SessionHint = {
  level: number;
  text: string;
  revealedSolution: boolean;
};

export type SessionRecapPoint = NonNullable<LessonPayload['knowledge_points']>[number];

type SessionActionInputs = {
  id: string;
  activity: SessionActivity | undefined;
  exerciseId: string | undefined;
  currentResult: SessionAttemptResult | null;
  recapPoint: SessionRecapPoint | undefined;
  sessionQuery: { data: SessionPayload };
  navigate: UseNavigateResult<'/session/$id'>;
  queryClient: QueryClient;
  setShown: Dispatch<SetStateAction<{ activityId: string; exerciseId: string } | null>>;
  setResult: Dispatch<SetStateAction<SessionAttemptResult | null>>;
  setSubmitError: Dispatch<SetStateAction<string>>;
  setHints: Dispatch<SetStateAction<SessionHint[]>>;
  setTutorUnavailable: Dispatch<SetStateAction<boolean>>;
};

export async function saveActivityProgress(
  sessionId: string,
  activityId: string,
  progress: SessionActivity['progress'] & { complete?: boolean },
) {
  const response = await apiFetch(`/api/sessions/${sessionId}/activities/${activityId}/progress`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(progress),
  }).catch(() => null);
  if (!response?.ok) throw new Error('Your progress was not saved. Please try again.');
}

async function continueActivity(sessionId: string, activityId: string, body?: { after: 'final' }) {
  const response = await apiFetch(`/api/sessions/${sessionId}/activities/${activityId}/continue`, {
    method: 'POST',
    ...(body
      ? {
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (response.status !== 200 && response.status !== 409)
    throw new Error('Could not continue. Please try again.');
  return response;
}

export function useSessionActions({
  id,
  activity,
  exerciseId,
  currentResult,
  recapPoint,
  sessionQuery,
  navigate,
  queryClient,
  setShown,
  setResult,
  setSubmitError,
  setHints,
  setTutorUnavailable,
}: SessionActionInputs) {
  const [progressError, setProgressError] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [continuing, setContinuing] = useState(false);
  const [endingSession, setEndingSession] = useState(false);
  const [endSessionError, setEndSessionError] = useState('');
  const [markingLessonViewed, setMarkingLessonViewed] = useState(false);
  const hintButton = useRef<HTMLButtonElement>(null);

  const markLessonViewed = async () => {
    if (!activity) return;
    setMarkingLessonViewed(true);
    setProgressError('');
    try {
      await saveActivityProgress(id, activity.id, {
        lessonViewed: true,
      });
      await queryClient.invalidateQueries({ queryKey: ['session', id] });
    } catch {
      setProgressError('Your progress was not saved. Please try again.');
    } finally {
      setMarkingLessonViewed(false);
    }
  };

  const completeActivity = async () => {
    if (!activity) return;
    setContinuing(true);
    setProgressError('');
    try {
      await saveActivityProgress(id, activity.id, {
        complete: true,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: sessionQueryOptions(id).queryKey }),
        invalidateLearningProgressQueries(queryClient),
        ...(activity.kind === 'review' || activity.kind === 'multistep'
          ? [queryClient.invalidateQueries({ queryKey: quizQueryKeyRoot })]
          : []),
      ]);
    } catch {
      setProgressError('Your progress was not saved. Please try again.');
    } finally {
      setContinuing(false);
    }
  };

  const submitAnswer = async (answer: unknown, durationMs: number) => {
    if (!exerciseId || !activity) return;
    setSubmittingAnswer(true);
    setSubmitError('');
    const mode =
      activity.kind === 'quick_check'
        ? 'assessment'
        : activity.kind === 'review' || activity.kind === 'multistep'
          ? 'review'
          : 'practice';
    try {
      const response = await apiFetch('/api/attempts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ exerciseId, activityId: activity.id, answer, mode, durationMs }),
      });
      const data = (await response.json().catch(() => ({}))) as AttemptResponse;
      const { activityCompleted, ...attemptResult } = data;
      if (response.status === 409) {
        await queryClient.invalidateQueries({ queryKey: ['session', id] });
        return;
      }
      if (response.ok || (response.status === 422 && data.status === 'invalid')) {
        setResult({ ...data, exerciseId, durationMs });
        if (activity.kind !== 'learn') {
          setShown(data.retryAllowed === true ? null : { activityId: activity.id, exerciseId });
        }
      } else {
        setSubmitError(typeof data.error === 'string' ? data.error : 'Your answer was not saved.');
      }
      if (response.ok && data.status !== 'invalid') {
        // Client-side lesson navigation must retain the same feedback a document reload restores.
        const { queryKey } = sessionQueryOptions(id);
        await queryClient.cancelQueries({ queryKey, exact: true });
        queryClient.setQueryData(queryKey, (session) =>
          session
            ? {
                ...session,
                activities: session.activities.map((item) =>
                  item.id === activity.id
                    ? { ...item, lastAttempt: { ...attemptResult, exerciseId, durationMs } }
                    : item,
                ),
              }
            : session,
        );
        const isReview = mode === 'review';
        void Promise.all([
          queryClient.invalidateQueries({
            queryKey,
            refetchType: 'none',
          }),
          ...(activityCompleted === true
            ? [
                invalidateLearningProgressQueries(queryClient),
                ...(isReview
                  ? [queryClient.invalidateQueries({ queryKey: quizQueryKeyRoot })]
                  : []),
              ]
            : [
                queryClient.invalidateQueries({ queryKey: progressQueryOptions().queryKey }),
                ...(isReview
                  ? [
                      invalidateStudyPlanQueries(queryClient),
                      queryClient.invalidateQueries({ queryKey: reviewsQueryOptions().queryKey }),
                    ]
                  : []),
              ]),
        ]);
        setHints([]);
        setTutorUnavailable(false);
      }
    } catch {
      setSubmitError('Your answer was not saved. Check your connection and try again.');
    } finally {
      setSubmittingAnswer(false);
    }
  };
  const handleHint = (nextHint: {
    level: number;
    text: string;
    revealedSolution: boolean;
    tutorUnavailable?: boolean;
  }) => {
    if (nextHint.text) {
      const entry = {
        level: nextHint.level,
        text: nextHint.text,
        revealedSolution: nextHint.revealedSolution,
      };
      setHints((current) => {
        const existingIndex = current.findIndex((hint) => hint.level === entry.level);
        if (existingIndex < 0) return [...current, entry];
        const updated = [...current];
        updated[existingIndex] = entry;
        return updated;
      });
    }
    setTutorUnavailable(Boolean(nextHint.tutorUnavailable));
  };
  const continueNext = useCallback(async () => {
    if (!activity) return;
    setContinuing(true);
    setProgressError('');
    try {
      const currentExerciseId = exerciseId;
      if (activity.kind !== 'learn' && currentExerciseId) {
        const completedExerciseIds = new Set([
          ...(activity.progress?.completedExerciseIds ?? []),
          currentExerciseId,
        ]);
        const nextExerciseId = activity.exerciseIds.find(
          (candidate) => !completedExerciseIds.has(candidate),
        );
        if (nextExerciseId) {
          const currentOutcome = currentResult?.outcome;
          setShown(null);
          queryClient.setQueryData(sessionQueryOptions(id).queryKey, (session) => {
            if (!session) return session;
            return {
              ...session,
              activities: session.activities.map((item) =>
                item.id === activity.id
                  ? {
                      ...item,
                      exerciseId: nextExerciseId,
                      progress: {
                        ...item.progress,
                        completedExerciseIds: [
                          ...new Set([
                            ...(item.progress?.completedExerciseIds ?? []),
                            currentExerciseId,
                          ]),
                        ],
                        ...(currentOutcome
                          ? {
                              outcomes: {
                                ...(item.progress?.outcomes ?? {}),
                                [currentExerciseId]: currentOutcome,
                              },
                            }
                          : {}),
                      },
                    }
                  : item,
              ),
            };
          });
          void queryClient.invalidateQueries({ queryKey: ['session', id] });
          return;
        }
      }
      if (activity.kind === 'learn') {
        const response = await continueActivity(id, activity.id, { after: 'final' });
        if (response.status === 200) {
          setShown(null);
          await queryClient.invalidateQueries({ queryKey: ['session', id] });
        }
      } else {
        await queryClient.invalidateQueries({ queryKey: ['session', id] });
        setShown(null);
      }
    } catch {
      setProgressError('Could not continue. Please try again.');
    } finally {
      setContinuing(false);
    }
  }, [activity, currentResult, exerciseId, id, queryClient, setShown]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        recapPoint ||
        event.defaultPrevented ||
        event.isComposing ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
          ['radio', 'checkbox', 'combobox'].includes(target.getAttribute('role') ?? ''))
      ) {
        return;
      }
      if (event.key.toLowerCase() === 'h') {
        event.preventDefault();
        hintButton.current?.click();
      } else if (event.key.toLowerCase() === 'n' || event.key === 'ArrowRight') {
        if (currentResult && currentResult.status !== 'invalid' && !currentResult.retryAllowed) {
          event.preventDefault();
          void continueNext();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [continueNext, currentResult, recapPoint]);
  const continueLessonRunner = async () => {
    if (!activity) return;
    await continueActivity(id, activity.id);
    await queryClient.invalidateQueries({ queryKey: ['session', id] });
  };

  const endSession = async () => {
    setEndingSession(true);
    setEndSessionError('');
    try {
      const response = await apiFetch(`/api/sessions/${id}/end`, { method: 'POST' });
      if (!response.ok) throw new Error('Could not finish session');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: sessionQueryKeyRoot }),
        invalidateLearningProgressQueries(queryClient),
        queryClient.fetchQuery(learnQueryOptions()),
      ]);
      const quizId = sessionQuery.data.quizFollowUp;
      if (quizId) {
        await queryClient.invalidateQueries({ queryKey: ['quiz', quizId] });
        await navigate({ to: '/quizzes/$id', params: { id: quizId }, search: {} });
      } else {
        await navigate({ to: '/' });
      }
    } catch {
      setEndSessionError('Could not return Home. Please try again.');
    } finally {
      setEndingSession(false);
    }
  };

  return {
    markLessonViewed,
    completeActivity,
    submitAnswer,
    handleHint,
    hintButton,
    continueNext,
    continueLessonRunner,
    endSession,
    progressError,
    submittingAnswer,
    continuing,
    endingSession,
    endSessionError,
    markingLessonViewed,
  };
}
