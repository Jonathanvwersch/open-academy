import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { refreshQueries } from '../../api/refresh-queries.js';
import { SessionSkeleton } from '../../components/skeletons.js';
import { Button } from '../../components/ui/button.js';
import { readBrowserStorage, writeBrowserStorage } from '../../lib/browser-storage.js';
import { useReportLearningActivity } from '../../lib/current-learning-activity.js';
import { invalidateLearningProgressQueries } from '../course/queries.js';
import { exerciseQueryOptions } from '../exercises/queries.js';
import { LessonRunner } from '../lessons/lesson-runner.js';
import { lessonQueryOptions, lessonRunQueryOptions } from '../lessons/queries.js';
import { projectQueryOptions } from '../projects/queries.js';
import { QuizStart } from '../quizzes/quiz-start.js';
import { useTutorSidebar } from '../tutor/tutor-sidebar.js';
import { sessionActivityLabel } from './activity-label.js';
import { PaperActivity } from './paper-activity.js';
import { chosenActivity, sessionQueryOptions } from './queries.js';
import { renderMultistepContext, sessionActivityDetails } from './session-activity-details.js';
import { SessionActivityHeader } from './session-activity-header.js';
import { SessionActivityView } from './session-activity-view.js';
import { SessionCompletion } from './session-completion.js';
import {
  type SessionAttemptResult,
  type SessionHint,
  saveActivityProgress,
  useSessionActions,
} from './use-session-actions.js';

const Route = getRouteApi('/session/$id');
export function SessionPage() {
  const navigate = useNavigate({ from: '/session/$id' });
  const { id } = Route.useParams();
  const { activity: requestedActivityId, step: searchStep } = Route.useSearch();
  const step = typeof searchStep === 'number' ? String(searchStep) : searchStep;
  const queryClient = useQueryClient();
  const tutorSidebar = useTutorSidebar();
  const [result, setResult] = useState<SessionAttemptResult | null>(null);
  const [shown, setShown] = useState<{ activityId: string; exerciseId: string } | null>(null);
  const [submitError, setSubmitError] = useState('');
  const [hints, setHints] = useState<SessionHint[]>([]);
  const [tutorUnavailable, setTutorUnavailable] = useState(false);
  const [completedLessonChecks, setCompletedLessonChecks] = useState<Set<string>>(new Set());
  const previousActivityRoute = useRef<{ sessionId: string; activityId: string } | null>(null);
  const questionFrame = useRef<HTMLDivElement>(null);
  const questionContent = useRef<HTMLDivElement>(null);
  const lastQuestionLayout = useRef<{ width: number; height: number; kind: string } | null>(null);
  const [questionLayout, setQuestionLayout] = useState<{
    key: string;
    width: number;
    height: number;
  } | null>(null);
  const [timeAnchor, setTimeAnchor] = useState<{ serverTime: number; clientTime: number } | null>(
    null,
  );
  const sessionQuery = useSuspenseQuery(sessionQueryOptions(id));
  const [clock, setClock] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (sessionQuery.data?.serverNow) {
      setTimeAnchor({
        serverTime: Date.parse(sessionQuery.data.serverNow),
        clientTime: Date.now(),
      });
    }
  }, [sessionQuery.data?.serverNow]);
  const session = sessionQuery.data;
  const activities = session.activities;
  const activitiesById = new Map(activities.map((item) => [item.id, item] as const));
  const requested = requestedActivityId ? activitiesById.get(requestedActivityId) : undefined;
  const requestedCompletedActivity = requested?.status === 'completed' ? requested : undefined;
  const shownActivity = shown ? activities.find((item) => item.id === shown.activityId) : undefined;
  const activity = shownActivity ?? chosenActivity(session, requestedActivityId);
  const navigateToLessonStep = useCallback(
    (nextStep?: string, replace = false) => {
      const stepValue = nextStep && /^\d+$/.test(nextStep) ? Number(nextStep) : nextStep;
      void navigate({
        search: (previous) => ({ ...previous, step: stepValue }),
        replace,
      });
    },
    [navigate],
  );
  useEffect(() => {
    if (!activity) return;
    const nextActivity = activities
      .filter((item) => item.idx > activity.idx && item.status === 'planned')
      .sort((a, b) => a.idx - b.idx)[0];
    for (const item of [activity, nextActivity]) {
      if (!item) continue;
      for (const exerciseId of item.exerciseIds) {
        void queryClient.prefetchQuery(exerciseQueryOptions(exerciseId));
      }
    }
    if (nextActivity?.kind === 'learn' && nextActivity.lessonAvailable && nextActivity.conceptId) {
      void queryClient.prefetchQuery(lessonQueryOptions(nextActivity.conceptId));
      void queryClient.prefetchQuery(
        lessonRunQueryOptions(nextActivity.conceptId, nextActivity.id),
      );
    }
  }, [activities, activity, queryClient]);
  const showingRequestedCompletedActivity = Boolean(
    activity && activity.id === requestedCompletedActivity?.id && !activity.lessonQuiz,
  );
  const labProjectId = activity?.kind === 'lab' ? activity.projectId : undefined;
  const labProjectQuery = useQuery({
    ...projectQueryOptions(labProjectId ?? ''),
    enabled: Boolean(labProjectId),
  });
  const lessonRunConceptId =
    activity?.kind === 'learn' && activity.conceptId && activity.lessonAvailable
      ? activity.conceptId
      : null;
  const lessonRunQuery = useQuery({
    ...lessonRunQueryOptions(lessonRunConceptId, activity?.id),
    enabled: Boolean(lessonRunConceptId),
    retry: false,
  });
  const exerciseId = shownActivity && shown ? shown.exerciseId : activity?.exerciseId;
  const currentResult = exerciseId && result?.exerciseId === exerciseId ? result : null;
  const lessonQuery = useSuspenseQuery(
    lessonQueryOptions(
      activity &&
        ['learn', 'practice', 'remediate', 'transfer'].includes(activity.kind) &&
        activity.lessonAvailable
        ? (activity.conceptId ?? null)
        : null,
    ),
  );
  const lesson = lessonQuery.data;
  const lessonRunnerActive = activity?.lessonRunner ?? false;
  const recapStepIndex = step !== undefined && /^\d+$/.test(step) ? Number(step) - 1 : -1;
  const recapPointId = lesson?.knowledge_points?.[recapStepIndex]?.id;
  const recapRun = lessonRunQuery.data?.run;
  const recapPoint =
    !lessonRunnerActive &&
    activity?.kind === 'learn' &&
    lesson?.final === exerciseId &&
    recapPointId &&
    recapRun?.points.some((point) => point.id === recapPointId && point.status === 'passed')
      ? lesson?.knowledge_points?.find((point) => point.id === recapPointId)
      : undefined;
  useEffect(() => {
    const previous = previousActivityRoute.current;
    const activityChanged = previous?.sessionId === id && previous.activityId !== activity?.id;
    const isLessonActivity =
      activity?.kind === 'learn' && Boolean(activity.conceptId) && activity.lessonAvailable;
    const invalidExplainStep =
      !lessonRunnerActive &&
      step !== undefined &&
      /^\d+$/.test(step) &&
      activity?.kind === 'learn' &&
      lesson?.final === exerciseId &&
      !recapPoint;
    if (step !== undefined && (!isLessonActivity || activityChanged)) {
      navigateToLessonStep(undefined, true);
    } else if (invalidExplainStep) {
      navigateToLessonStep('explain', true);
    }
    if (activity?.id) {
      previousActivityRoute.current = { sessionId: id, activityId: activity.id };
    } else if (previous?.sessionId !== id) {
      previousActivityRoute.current = null;
    }
  }, [
    activity?.conceptId,
    activity?.id,
    activity?.kind,
    activity?.lessonAvailable,
    exerciseId,
    id,
    lesson?.final,
    lessonRunnerActive,
    navigateToLessonStep,
    recapPoint,
    step,
  ]);
  const exerciseQuery = useQuery({
    ...exerciseQueryOptions(lessonRunnerActive ? null : (exerciseId ?? null)),
    throwOnError: true,
  });
  const questionLayoutKey = activity && exerciseId ? `${activity.id}:${exerciseId}` : '';
  useLayoutEffect(() => {
    const frame = questionFrame.current;
    if (!frame || !questionLayoutKey || lessonRunnerActive) return;
    const content =
      !exerciseQuery.isPending &&
      !currentResult &&
      !recapPoint &&
      !hints.length &&
      !submitError &&
      !tutorUnavailable
        ? questionContent.current
        : null;
    let active = true;
    const update = () => {
      if (!active || !frame.isConnected || frame.getBoundingClientRect().width <= 0) return;
      const width = Math.round(frame.getBoundingClientRect().width);
      const previous = lastQuestionLayout.current;
      setQuestionLayout((current) => {
        if (current?.key === questionLayoutKey && current.width === width) return current;
        return previous?.width === width && previous.kind === activity?.kind
          ? { key: questionLayoutKey, width, height: previous.height }
          : null;
      });
      // The minimum lives on the outer card, so its inner content remains an
      // intrinsic measurement. Never record feedback or carry an imposed floor forward.
      if (content && content.getBoundingClientRect().height > 0) {
        lastQuestionLayout.current = {
          width,
          height: content.getBoundingClientRect().height,
          kind: activity?.kind ?? '',
        };
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    if (content) observer.observe(content);
    void document.fonts.ready.then(update);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [
    activity?.kind,
    currentResult,
    exerciseQuery.isPending,
    hints.length,
    lessonRunnerActive,
    questionLayoutKey,
    recapPoint,
    submitError,
    tutorUnavailable,
  ]);
  const questionMinHeight =
    questionLayout?.key === questionLayoutKey ? questionLayout.height : undefined;
  const activityScrollKey = activity
    ? `${activity.id}:${activity.progress?.lessonViewed ?? ''}`
    : '';
  useEffect(() => {
    if (activityScrollKey) window.scrollTo({ top: 0 });
  }, [activityScrollKey]);
  useEffect(() => {
    if (activity?.id && exerciseId) {
      setResult((current) => {
        if (current?.exerciseId === exerciseId) return current;
        const lastAttempt = activity.lastAttempt;
        return lastAttempt && lastAttempt.exerciseId === exerciseId
          ? { ...lastAttempt, exerciseId, status: lastAttempt.status ?? 'graded' }
          : null;
      });
      setHints([]);
      setTutorUnavailable(false);
      setSubmitError('');
    }
  }, [activity?.id, activity?.lastAttempt, exerciseId]);
  useEffect(() => {
    const session = sessionQuery.data;
    if (!session?.startedAt || !session.plannedMinutes || session.quizFollowUp) return;
    const elapsed =
      timeAnchor && session.startedAt
        ? Math.max(
            0,
            Math.floor(
              (timeAnchor.serverTime -
                Date.parse(session.startedAt) +
                (clock - timeAnchor.clientTime)) /
                60_000,
            ),
          )
        : 0;
    const key = `replanned:${id}`;
    if (elapsed > session.plannedMinutes * 1.3 && !readBrowserStorage('sessionStorage', key)) {
      writeBrowserStorage('sessionStorage', key, 'true');
      void apiFetch(`/api/sessions/${id}/replan`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          remainingBudgetMinutes: Math.max(0, session.plannedMinutes - elapsed),
        }),
      })
        .then((response) => {
          if (!response.ok) throw new Error('Replan failed');
          void invalidateLearningProgressQueries(queryClient);
          return refreshQueries(queryClient, { queryKey: ['session', id] });
        })
        .catch(() => writeBrowserStorage('sessionStorage', key, null));
    }
  }, [clock, id, queryClient, sessionQuery.data, timeAnchor]);
  useEffect(() => {
    if (lessonRunnerActive) return;
    if (!activity) {
      tutorSidebar.clearContext();
      return;
    }
    const allowed = !['review', 'multistep', 'quick_check', 'assessment'].includes(activity.kind);
    tutorSidebar.setContext({
      conceptId: activity.conceptId ?? undefined,
      conceptTitle: activity.conceptTitle ?? undefined,
      activityId: activity.id,
      exerciseId: recapPoint ? undefined : exerciseId,
      knowledgePointId: recapPoint?.id,
      lessonStage: recapPoint
        ? 'step'
        : activity.kind === 'learn' && lesson?.final === exerciseId
          ? 'explain'
          : undefined,
      questionLabel:
        activity.kind === 'learn' && lesson?.final === exerciseId
          ? 'Explain it'
          : exerciseId && activity.exerciseIds.length > 1
            ? `Question ${activity.exerciseIds.indexOf(exerciseId) + 1} of ${activity.exerciseIds.length}`
            : undefined,
      page: 'session',
      pageLabel: recapPoint
        ? `${activity.conceptTitle} · ${recapPoint.title}`
        : (activity.conceptTitle ?? undefined),
      allowed,
      enabled: sessionQuery.data.tutorEnabled,
    });
    return () => tutorSidebar.clearContext();
  }, [
    activity,
    exerciseId,
    lesson?.final,
    lessonRunnerActive,
    recapPoint,
    sessionQuery.data.tutorEnabled,
    tutorSidebar,
  ]);

  const actions = useSessionActions({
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
  });
  const { endSession, endingSession, endSessionError, continueLessonRunner } = actions;

  const { activityTitle, headerTopics, isMixedReview, reviewTopicTitles } = sessionActivityDetails(
    activity,
    labProjectQuery.data?.project.title,
  );
  useReportLearningActivity(activityTitle, isMixedReview ? reviewTopicTitles : undefined);

  if (!activity || activityTitle === undefined) {
    return (
      <div className="space-y-4">
        {session.returnCourse && (
          <Button asChild>
            <Link to="/courses/$courseId" params={{ courseId: session.returnCourse }}>
              Continue your original course
            </Link>
          </Button>
        )}
        <SessionCompletion
          sessionId={id}
          deferredReviewId={session.current.deferredReviewId}
          xp={session.xp}
          onFinish={endSession}
          finishing={endingSession}
          error={endSessionError}
        />
      </div>
    );
  }
  if (activity.kind === 'mixed_quiz') {
    return (
      <QuizStart
        key={activity.id}
        sessionId={id}
        activityId={activity.id}
        minutes={activity.plannedMinutes}
      />
    );
  }
  const multistepContext = renderMultistepContext(activity.multistep?.context);
  if (showingRequestedCompletedActivity) {
    const title = isMixedReview
      ? 'Mixed review'
      : activity.kind === 'paper'
        ? 'Paper reading'
        : (activity.multistep?.title ??
          activity.conceptTitle ??
          sessionActivityLabel(activity.kind));
    return (
      <section className="space-y-6">
        <SessionActivityHeader
          title={title}
          label={sessionActivityLabel(activity.kind)}
          subtitle={
            isMixedReview
              ? reviewTopicTitles
              : activity.multistep
                ? activity.multistep.conceptTitle
                : undefined
          }
        />
        {multistepContext}
        <p role="status">{title} complete.</p>
        <Button asChild>
          <Link to="/session/$id" params={{ id }} search={{}}>
            Continue
          </Link>
        </Button>
      </section>
    );
  }
  const activityLabel = sessionActivityLabel(activity.kind);
  const lessonLink = activity.multistep?.lessonAvailable
    ? { conceptId: activity.multistep.conceptId, from: id }
    : activity.conceptId && activity.lessonAvailable
      ? { conceptId: activity.conceptId, from: id }
      : undefined;
  const finalAnswered =
    !lesson?.final || (activity?.progress?.completedExerciseIds ?? []).includes(lesson.final);
  if (lessonRunnerActive && activity?.kind === 'learn' && activity.conceptId) {
    return (
      <LessonRunner
        key={activity.id}
        conceptId={activity.conceptId}
        activityId={activity.id}
        session={{ id, open: session.status === 'planned' || session.status === 'active' }}
        title={activity.conceptTitle ?? activity.conceptId}
        activityLabel={activityLabel}
        lessonLink={lessonLink}
        tutorEnabled={sessionQuery.data.tutorEnabled}
        finalAnswered={Boolean(finalAnswered)}
        step={step}
        onStepChange={navigateToLessonStep}
        onContinue={continueLessonRunner}
      />
    );
  }
  if (activity.kind === 'paper') {
    return (
      <section className="space-y-6">
        <SessionActivityHeader title="Paper reading" label="Paper" />
        <PaperActivity
          sessionId={id}
          activityId={activity.id}
          completed={activity.status === 'completed'}
          tutorEnabled={sessionQuery.data.tutorEnabled}
          onSkip={async () => {
            await saveActivityProgress(id, activity.id, { complete: true });
            await Promise.all([
              refreshQueries(queryClient, { queryKey: ['session', id] }),
              invalidateLearningProgressQueries(queryClient),
            ]);
          }}
        />
      </section>
    );
  }
  if (activity.kind === 'learn' && lesson?.knowledge_points?.length && !exerciseQuery.data) {
    return <SessionSkeleton />;
  }
  return (
    <SessionActivityView
      activity={activity}
      id={id}
      step={step}
      sessionQuery={sessionQuery}
      labProjectQuery={labProjectQuery}
      lessonRunQuery={lessonRunQuery}
      lesson={lesson}
      exerciseId={exerciseId}
      currentResult={currentResult}
      review={{ isMixedReview, reviewTopicTitles, headerTopics, multistepContext }}
      activityTitle={activityTitle}
      activityLabel={activityLabel}
      lessonLink={lessonLink}
      recapPoint={recapPoint}
      navigateToLessonStep={navigateToLessonStep}
      completedLessonChecks={completedLessonChecks}
      setCompletedLessonChecks={setCompletedLessonChecks}
      queryClient={queryClient}
      exerciseQuery={exerciseQuery}
      actions={actions}
      questionRefs={{ questionFrame, questionContent }}
      questionMinHeight={questionMinHeight}
      questionFeedback={{ submitError, hints, tutorUnavailable }}
    />
  );
}
