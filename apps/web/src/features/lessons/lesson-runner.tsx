import type { QuizReviewPayload } from '@open-academy/engine/api';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ThinkingIndicator } from '../../components/thinking-indicator.js';
import { Alert, AlertDescription } from '../../components/ui/alert.js';
import { Button } from '../../components/ui/button.js';
import { type LessonLink, SessionActivityHeader } from '../sessions/session-activity-header.js';
import { LessonBlock } from './lesson-block.js';
import { LessonCourseLine } from './lesson-course-line.js';
import { LessonMarkdown as Markdown } from './lesson-markdown.js';
import { LessonProblemCard, PracticeProblemCard } from './lesson-problem-card.js';
import { LessonQuizPanel } from './lesson-quiz-panel.js';
import { LessonSteps } from './lesson-steps.js';
import { lessonQueryOptions, lessonRunQueryOptions } from './queries.js';
import { type StableCardHeights, useLessonRunnerActions } from './use-lesson-runner-actions.js';
import { useLessonStepNavigation } from './use-lesson-step-navigation.js';
import { useLessonTutorContext } from './use-lesson-tutor-context.js';

export { LessonMarkdown } from './lesson-markdown.js';
export { LessonSteps };

export function LessonRunner({
  conceptId,
  activityId,
  session,
  title,
  activityLabel,
  lessonLink,
  tutorEnabled,
  finalAnswered,
  step,
  onStepChange,
  onContinue,
}: {
  conceptId: string;
  activityId: string;
  session: { id: string; open: boolean };
  title: string;
  activityLabel: string;
  lessonLink?: LessonLink;
  tutorEnabled: boolean;
  finalAnswered: boolean;
  step?: string;
  onStepChange: (step?: string, replace?: boolean) => void;
  onContinue: () => Promise<void>;
}) {
  const sessionId = session.id;
  const queryOptions = lessonRunQueryOptions(conceptId, activityId);
  const query = useSuspenseQuery(queryOptions);
  const lesson = useSuspenseQuery(lessonQueryOptions(conceptId)).data;
  const state = query.data.run;
  const reviewRequired = state?.quiz.reviewRequired ?? [];
  const firstPendingStep = state?.quiz.last?.perStep.find((step) =>
    reviewRequired.some(
      (review) => review.pointId === step.pointId && review.answered < review.needed,
    ),
  );
  const doneReviewQuestions = reviewRequired.reduce((done, review) => done + review.answered, 0);
  const totalReviewQuestions = reviewRequired.reduce((total, review) => total + review.needed, 0);
  const hasWarmupAnswers = reviewRequired.some((review) => review.answered > 0);
  const missedQuizSteps = state?.quiz.last
    ? state.quiz.last.perStep.filter((step) =>
        reviewRequired.length
          ? reviewRequired.some((review) => review.pointId === step.pointId)
          : step.correct < step.total,
      )
    : [];
  const [startAttempt, setStartAttempt] = useState(0);
  const visibleProblemId =
    state?.pendingPracticeProblem?.id ??
    state?.pendingProblem?.id ??
    state?.lastAnsweredProblem?.id;
  const previousProblemId = useRef(visibleProblemId);
  const problemCardRef = useRef<HTMLDivElement>(null);
  const problemPromptRef = useRef<HTMLDivElement>(null);
  const [stableCardHeights, setStableCardHeights] = useState<StableCardHeights | null>(null);
  const [quizReview, setQuizReview] = useState<QuizReviewPayload | null>(null);
  const [quizPosition, setQuizPosition] = useState<{ attemptId: string; index: number } | null>(
    null,
  );
  const quizItems = state?.quiz.current?.items ?? [];
  const unansweredQuizIndex = quizItems.findIndex((item) => !item.answered);
  const defaultQuizQuestionIndex =
    unansweredQuizIndex >= 0 ? unansweredQuizIndex : Math.max(0, quizItems.length - 1);
  const quizAttemptId = state?.quiz.current?.attemptId;
  const quizQuestionIndex =
    quizAttemptId && quizPosition?.attemptId === quizAttemptId
      ? Math.min(quizPosition.index, Math.max(0, quizItems.length - 1))
      : defaultQuizQuestionIndex;
  const currentQuizItem = quizItems[quizQuestionIndex];
  const lastQuizQuestion = quizQuestionIndex === quizItems.length - 1;
  const activePoint = state
    ? (lesson?.knowledge_points?.find((point) => point.id === state.currentPointId) ?? undefined)
    : undefined;
  const lastStepAnswer = state?.lastAnsweredProblem?.practiceOnly
    ? undefined
    : state?.lastAnsweredProblem;
  const answeredPoint =
    lastStepAnswer && !state?.pendingProblem
      ? lesson?.knowledge_points?.find((point) => point.id === lastStepAnswer.knowledgePointId)
      : undefined;
  const point = answeredPoint ?? activePoint ?? state?.currentPoint;
  // The engine advances on a passing answer while the learner is still viewing its feedback.
  const currentStepId =
    state?.status === 'in_progress' ? (point?.id ?? state.currentPointId) : state?.currentPointId;
  const contextProblem = state?.pendingProblem ?? lastStepAnswer;
  const currentStepIndex = state?.points.findIndex((point) => point.id === currentStepId) ?? -1;

  useEffect(() => {
    if (previousProblemId.current && visibleProblemId !== previousProblemId.current) {
      const cardTop = problemCardRef.current?.getBoundingClientRect().top;
      const navHeight =
        document.querySelector('nav[aria-label="Main navigation"]')?.getBoundingClientRect()
          .height ?? 0;
      if (cardTop !== undefined && cardTop < navHeight) {
        window.scrollBy({ top: cardTop - navHeight, behavior: 'auto' });
      }
    }
    previousProblemId.current = visibleProblemId;
  }, [visibleProblemId]);

  const {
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
  } = useLessonStepNavigation({
    state,
    lesson,
    currentStepId,
    currentStepIndex,
    point,
    reviewRequired,
    finalAnswered,
    step,
    onStepChange,
  });

  // If practice replaced the last answer, fetch the next question on returning to the active step.
  const needsNextProblem =
    state?.status === 'in_progress' &&
    !contextProblem &&
    Boolean(state.lastAnsweredProblem?.practiceOnly) &&
    !practicePointId &&
    (step === undefined || step === String(currentStepIndex + 1));
  const startKey = `${startAttempt}:${needsNextProblem ? state.lastAnsweredProblem?.id : ''}`;

  const tutorLessonStage = useLessonTutorContext({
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
  });

  const {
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
  } = useLessonRunnerActions({
    conceptId,
    activityId,
    sessionId,
    state,
    needsNextProblem,
    startKey,
    practiceMode,
    firstPendingStep,
    finalAnswered,
    pointId: point?.id,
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
  });

  if (!state)
    return (
      <section className="space-y-6">
        <SessionActivityHeader
          context={<LessonCourseLine course={query.data.course} />}
          title={title}
          label={activityLabel}
          lessonLink={lessonLink}
        />
        {error ? (
          <div className="space-y-4">
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
            <Button
              type="button"
              loading={busy}
              onClick={() => {
                setError('');
                setStartAttempt((attempt) => attempt + 1);
              }}
            >
              Retry
            </Button>
          </div>
        ) : (
          <ThinkingIndicator />
        )}
      </section>
    );

  if (state.status === 'needs_retry' && state.retry?.ready !== true) {
    const retryAfter = state.retry?.after ? Date.parse(state.retry.after) : Number.NaN;
    const reviewTitles =
      retryAfter > Date.now() ? [] : (state.retry?.reviewFirst.map(({ title }) => title) ?? []);
    return (
      <section className="space-y-2">
        <p>This lesson is paused.</p>
        <p>
          {reviewTitles.length
            ? `It comes back after a review of ${reviewTitles.join(' and ')}.`
            : 'It comes back tomorrow.'}
        </p>
      </section>
    );
  }

  const pointStatus = state.points.find((item) => item.id === displayedPoint?.id);
  const shownProblem = practiceMode ? practiceProblem : contextProblem;
  const practiceResult = state.lastAnsweredProblem?.result;
  const hasPracticeResult = Boolean(
    practiceMode &&
      state.lastAnsweredProblem?.practiceOnly &&
      state.lastAnsweredProblem.id === shownProblem?.id &&
      state.lastAnsweredProblem.knowledgePointId === practicePointId,
  );
  const practiceRetryAllowed = Boolean(
    practiceMode &&
      state.lastAnsweredProblem?.id === shownProblem?.id &&
      practiceResult &&
      'retryAllowed' in practiceResult &&
      practiceResult.retryAllowed === true,
  );
  const showingAnswer = practiceMode
    ? hasPracticeResult && !practiceRetryAllowed
    : Boolean(
        state.lastAnsweredProblem &&
          !state.pendingProblem &&
          state.lastAnsweredProblem.id === shownProblem?.id,
      );
  const warmupQuestionNumber = Math.min(
    doneReviewQuestions + (showingAnswer ? 0 : 1),
    totalReviewQuestions,
  );
  const stableHeightForCurrentPoint =
    stableCardHeights?.pointId === currentStepId ? stableCardHeights : null;
  const stepContent = displayedPoint ? (
    <section data-testid="lesson-step-content" className="space-y-4">
      {displayedPoint.id === lesson?.knowledge_points?.[0]?.id &&
      (lesson?.where_this_fits ?? state.where_this_fits) ? (
        <LessonBlock
          kind="fits"
          md={lesson?.where_this_fits ?? state.where_this_fits}
          prerequisites={state.prerequisites ?? lesson?.prerequisites}
        />
      ) : null}
      {displayedPoint.tldr ? <LessonBlock kind="tldr" md={displayedPoint.tldr} /> : null}
      <Markdown>{displayedPoint.explain}</Markdown>
      <LessonBlock kind="worked" md={displayedPoint.worked} />
    </section>
  ) : null;
  const sessionSubtitle = viewingPastStep
    ? displayedPoint?.title
    : state.status === 'completed'
      ? 'Lesson complete'
      : displayedPoint?.title;
  const showingQuizStage = Boolean(
    state.quiz.current ||
      quizReview ||
      (state.quiz.last && !state.quiz.last.passed) ||
      state.status === 'completed' ||
      state.status === 'quiz',
  );

  return (
    <section className="space-y-6">
      <SessionActivityHeader
        context={<LessonCourseLine course={query.data.course} />}
        title={title}
        label={activityLabel}
        lessonLink={lessonLink}
        handoff={
          session.open ? { sessionId, courseId: query.data.course?.id, conceptId } : undefined
        }
        subtitle={sessionSubtitle}
      />
      <LessonSteps
        state={state}
        viewingPastStep={viewingPastStep}
        viewingPointId={viewingPointId}
        currentPointId={currentStepId ?? undefined}
        viewStep={viewStep}
        returnToCurrentStep={returnToCurrentStep}
        viewExplain={() => viewStage('explain')}
        viewQuiz={() => viewStage('quiz')}
        activeStage={tutorLessonStage}
        explain={
          lesson?.final
            ? finalAnswered || state.status === 'completed'
              ? 'done'
              : viewingStage === 'explain' || state.status === 'quiz'
                ? 'current'
                : 'upcoming'
            : undefined
        }
        readOnly={Boolean(state.quiz.current)}
      />

      {warmupMode && shownProblem ? (
        <section data-testid="lesson-quiz-warmup" className="space-y-4">
          <p className="text-sm text-muted-foreground" data-testid="quiz-warmup-progress">
            Warm-up before the retake · {warmupQuestionNumber} of {totalReviewQuestions}
          </p>
          <PracticeProblemCard
            warmup
            shownProblem={shownProblem}
            pointStatus={pointStatus}
            state={state}
            conceptId={conceptId}
            activityId={activityId}
            tutorEnabled={tutorEnabled}
            practicePointId={practicePointId}
            practiceRetryAllowed={practiceRetryAllowed}
            hasPracticeResult={hasPracticeResult}
            showingAnswer={showingAnswer}
            doneReviewQuestions={doneReviewQuestions}
            totalReviewQuestions={totalReviewQuestions}
            busy={busy}
            busyAction={busyAction}
            onSubmit={submit}
            onContinueQuizWarmup={continueQuizWarmup}
            onStartPractice={(id) => void startPractice(id)}
          />
          <Button type="button" variant="ghost" disabled={busy} onClick={leaveQuizWarmup}>
            Do this later
          </Button>
        </section>
      ) : viewingPastStep ? (
        practiceMode && shownProblem ? (
          <>
            {stepContent}
            <PracticeProblemCard
              warmup={false}
              shownProblem={shownProblem}
              pointStatus={pointStatus}
              state={state}
              conceptId={conceptId}
              activityId={activityId}
              tutorEnabled={tutorEnabled}
              practicePointId={practicePointId}
              practiceRetryAllowed={practiceRetryAllowed}
              hasPracticeResult={hasPracticeResult}
              showingAnswer={showingAnswer}
              doneReviewQuestions={doneReviewQuestions}
              totalReviewQuestions={totalReviewQuestions}
              busy={busy}
              busyAction={busyAction}
              onSubmit={submit}
              onContinueQuizWarmup={continueQuizWarmup}
              onStartPractice={(id) => void startPractice(id)}
            />
          </>
        ) : (
          <>
            {stepContent}
            {pointStatus?.status === 'passed' && displayedPoint ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => void startPractice(displayedPoint.id)}
              >
                Practise this step
              </Button>
            ) : null}
          </>
        )
      ) : showingQuizStage ? (
        <LessonQuizPanel
          state={state}
          quizItems={quizItems}
          quizAttemptId={quizAttemptId}
          quizQuestionIndex={quizQuestionIndex}
          currentQuizItem={currentQuizItem}
          lastQuizQuestion={lastQuizQuestion}
          quizReview={quizReview}
          missedQuizSteps={missedQuizSteps}
          hasWarmupAnswers={hasWarmupAnswers}
          finalAnswered={finalAnswered}
          busy={busy}
          busyAction={busyAction}
          onSetQuizPosition={setQuizPosition}
          onSubmitQuizAnswer={(itemId, answer, durationMs, attemptId, index, last) =>
            void submitQuizAnswer(itemId, answer, durationMs, attemptId, index, last)
          }
          onSubmitLockedQuiz={() => void submitLockedQuiz()}
          onCloseQuizReview={() => setQuizReview(null)}
          onShowQuizReview={(attemptId) => void showQuizReview(attemptId)}
          onContinueQuizWarmup={continueQuizWarmup}
          onStartQuiz={() => void startQuiz()}
          onNext={() => void next()}
        />
      ) : (
        <>
          {stepContent}
          {shownProblem ? (
            <LessonProblemCard
              shownProblem={shownProblem}
              pointStatus={pointStatus}
              state={state}
              conceptId={conceptId}
              activityId={activityId}
              tutorEnabled={tutorEnabled}
              practiceRetryAllowed={practiceRetryAllowed}
              showingAnswer={showingAnswer}
              busy={busy}
              busyAction={busyAction}
              problemCardRef={problemCardRef}
              problemPromptRef={problemPromptRef}
              stableHeightForCurrentPoint={stableHeightForCurrentPoint}
              onSubmit={submit}
              onNext={() => void next()}
            />
          ) : needsNextProblem ? (
            error ? (
              <Button
                type="button"
                onClick={() => {
                  setError('');
                  setStartAttempt((attempt) => attempt + 1);
                }}
              >
                Retry
              </Button>
            ) : (
              <ThinkingIndicator />
            )
          ) : null}
        </>
      )}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}
