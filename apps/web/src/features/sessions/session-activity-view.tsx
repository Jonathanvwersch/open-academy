import type {
  AnswerOptions,
  ExercisePayload,
  LessonPayload,
  LessonRunPayload,
  ProjectPayload,
  SessionActivity,
  SessionPayload,
} from '@open-academy/engine/api';
import type { QueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react';
import { refreshQueries } from '../../api/refresh-queries.js';
import { Markdown } from '../../components/markdown.js';
import { ThinkingIndicator } from '../../components/thinking-indicator.js';
import { Alert, AlertDescription } from '../../components/ui/alert.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { invalidateLearningProgressQueries } from '../course/queries.js';
import { ExerciseForm } from '../exercises/exercise-form.js';
import { FeedbackPanel, FinalRetryNote, isFinalRetryResult } from '../exercises/feedback-panel.js';
import { HintLadder } from '../exercises/hint-ladder.js';
import { LessonBlock } from '../lessons/lesson-block.js';
import { LessonMarkdown, LessonSteps } from '../lessons/lesson-runner.js';
import { renderTutorSvgCodeBlock, TutorLauncher } from '../tutor/tutor-sidebar.js';
import { sessionActivityLabel } from './activity-label.js';
import { InlineLessonCheck } from './inline-lesson-check.js';
import { QuestionProgress, type QuestionState } from './question-progress.js';
import { SessionActivityHeader } from './session-activity-header.js';
import type {
  SessionAttemptResult,
  SessionHint,
  SessionRecapPoint,
  useSessionActions,
} from './use-session-actions.js';

type SessionActivityViewProps = {
  activity: SessionActivity;
  id: string;
  step: string | undefined;
  sessionQuery: { data: SessionPayload };
  labProjectQuery: { data: ProjectPayload | undefined };
  lessonRunQuery: { data: Pick<LessonRunPayload, 'run'> | undefined };
  lesson: LessonPayload | null;
  exerciseId: string | undefined;
  currentResult: SessionAttemptResult | null;
  review: {
    isMixedReview: boolean;
    reviewTopicTitles: string;
    headerTopics: NonNullable<SessionActivity['reviewTopics']>;
    multistepContext: ReactNode;
  };
  activityLabel: string;
  lessonLink: { conceptId: string; from: string } | undefined;
  recapPoint: SessionRecapPoint | undefined;
  navigateToLessonStep: (nextStep?: string, replace?: boolean) => void;
  completedLessonChecks: Set<string>;
  setCompletedLessonChecks: Dispatch<SetStateAction<Set<string>>>;
  queryClient: QueryClient;
  exerciseQuery: { data: ExercisePayload | null | undefined; isPending: boolean };
  actions: ReturnType<typeof useSessionActions>;
  questionRefs: {
    questionFrame: RefObject<HTMLDivElement | null>;
    questionContent: RefObject<HTMLDivElement | null>;
  };
  questionMinHeight: number | undefined;
  questionFeedback: {
    submitError: string;
    hints: SessionHint[];
    tutorUnavailable: boolean;
  };
};

export function SessionActivityView({
  activity,
  id,
  step,
  sessionQuery,
  labProjectQuery,
  lessonRunQuery,
  lesson,
  exerciseId,
  currentResult,
  review,
  activityLabel,
  lessonLink,
  recapPoint,
  navigateToLessonStep,
  completedLessonChecks,
  setCompletedLessonChecks,
  queryClient,
  exerciseQuery,
  actions,
  questionRefs,
  questionMinHeight,
  questionFeedback,
}: SessionActivityViewProps) {
  const { submitError, hints, tutorUnavailable } = questionFeedback;
  const { questionFrame, questionContent } = questionRefs;
  const { isMixedReview, reviewTopicTitles, headerTopics, multistepContext } = review;
  const {
    progressError,
    markLessonViewed,
    markingLessonViewed,
    submitAnswer,
    handleHint,
    hintButton,
    continueNext,
    completeActivity,
    continuing,
    submittingAnswer,
  } = actions;
  const mode =
    activity.kind === 'review' || activity.kind === 'multistep'
      ? 'review'
      : activity.kind === 'quick_check'
        ? 'assessment'
        : 'practice';
  const activityTitle =
    (isMixedReview ? 'Mixed review' : undefined) ??
    (activity.kind === 'lab' ? labProjectQuery.data?.project.title : undefined) ??
    activity.multistep?.title ??
    activity.conceptTitle ??
    (activity.kind === 'paper'
      ? 'Paper reading'
      : activity.kind === 'review'
        ? 'Review'
        : activity.kind === 'lab'
          ? 'Project'
          : ['quick_check', 'assessment'].includes(activity.kind)
            ? 'Quiz'
            : sessionActivityLabel(activity.kind));
  const canSubmitAnswer =
    !currentResult ||
    currentResult.status === 'invalid' ||
    currentResult.status === 'self_check_required' ||
    (currentResult.followUp === true && currentResult.retryAllowed === true) ||
    (Number(currentResult.correct) === 0 && currentResult.retryAllowed === true);
  const isExplainQuestion = activity.kind === 'learn' && lesson?.final === exerciseId;
  const explainRun = isExplainQuestion && activity.conceptId ? lessonRunQuery.data?.run : undefined;
  const triesLeft = Math.max(0, 2 - Number(currentResult?.attemptNo ?? 1));
  const helpActions =
    mode !== 'assessment' ? (
      <div className="flex flex-wrap gap-2">
        <HintLadder
          exerciseId={exerciseId ?? ''}
          activityId={activity.id}
          hintCount={exerciseQuery.data?.hintCount ?? 0}
          tutorEnabled={sessionQuery.data.tutorEnabled}
          onHint={handleHint}
          mode={mode === 'review' ? 'review' : 'practice'}
          buttonRef={hintButton}
        />
        {mode === 'practice' && exerciseId && sessionQuery.data.tutorEnabled ? (
          <TutorLauncher
            context={{
              conceptId: activity.conceptId ?? undefined,
              conceptTitle: activity.conceptTitle ?? undefined,
              activityId: activity.id,
              exerciseId,
              allowed: true,
              enabled: sessionQuery.data.tutorEnabled,
            }}
            greeting={
              currentResult && currentResult.status !== 'invalid'
                ? 'What would you like to know about this answer?'
                : undefined
            }
          />
        ) : null}
      </div>
    ) : null;
  const submitLabel =
    currentResult?.status === 'self_check_required'
      ? 'Submit self-check'
      : currentResult?.followUp === true && currentResult.retryAllowed === true
        ? 'Submit again'
        : Number(currentResult?.correct) === 0 && currentResult?.retryAllowed === true
          ? `Try again · ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left`
          : 'Submit answer';
  const currentResultOutcome = currentResult?.outcome ?? null;
  const completedExerciseIds = new Set(activity.progress?.completedExerciseIds ?? []);
  const questionStates: QuestionState[] = activity.exerciseIds.map((candidate) => {
    if (candidate === exerciseId) {
      return currentResultOutcome ?? 'current';
    }
    if (completedExerciseIds.has(candidate)) {
      return activity.progress?.outcomes?.[candidate] ?? 'done';
    }
    return 'upcoming';
  });
  const questionProgressLabel = activity.kind === 'multistep' ? 'Part' : 'Question';
  if (
    activity.kind === 'learn' &&
    !activity.progress?.lessonViewed &&
    !lesson?.knowledge_points?.length &&
    lesson?.blocks.length
  ) {
    const answeredOnServer = new Set(activity.progress?.completedExerciseIds ?? []);
    const checksPending = lesson.blocks.some(
      (block) =>
        block.exercise &&
        !completedLessonChecks.has(block.exercise) &&
        !answeredOnServer.has(block.exercise),
    );
    const orderedBlocks = [
      ...lesson.blocks.filter((block) => block.kind !== 'objective' && block.kind !== 'summary'),
      ...lesson.blocks.filter((block) => block.kind === 'summary'),
    ];
    return (
      <section className="space-y-6">
        <SessionActivityHeader
          title={activityTitle}
          label={activityLabel}
          lessonLink={lessonLink}
        />
        <div className="space-y-5">
          {orderedBlocks.map((block) => (
            <LessonBlock
              key={`${block.kind}-${block.md ?? block.exercise ?? 'block'}`}
              kind={block.kind}
              md={block.md}
            >
              {block.exercise ? (
                <InlineLessonCheck
                  key={`${activity.id}:${block.exercise}`}
                  exerciseId={block.exercise}
                  activityId={activity.id}
                  onDone={() =>
                    setCompletedLessonChecks((current) =>
                      new Set(current).add(block.exercise ?? ''),
                    )
                  }
                  onSaved={() => {
                    void queryClient.invalidateQueries({
                      queryKey: ['session', id],
                      refetchType: 'none',
                    });
                    void invalidateLearningProgressQueries(queryClient);
                  }}
                  onConflict={() => refreshQueries(queryClient, { queryKey: ['session', id] })}
                />
              ) : null}
            </LessonBlock>
          ))}
        </div>
        {progressError ? (
          <p role="alert" className="text-sm text-destructive">
            {progressError}
          </p>
        ) : null}
        <Button
          type="button"
          onClick={markLessonViewed}
          loading={markingLessonViewed}
          disabled={checksPending}
        >
          Continue to practice
        </Button>
        {checksPending ? (
          <p className="text-sm text-muted-foreground">
            Answer or skip the check above to continue.
          </p>
        ) : null}
      </section>
    );
  }
  return (
    <section className="space-y-6">
      <SessionActivityHeader
        title={activityTitle}
        label={activityLabel}
        lessonLink={
          isMixedReview || (isExplainQuestion && canSubmitAnswer) ? undefined : lessonLink
        }
        lessonLinkPosition={activity.multistep ? 'below' : undefined}
        subtitle={
          isMixedReview
            ? reviewTopicTitles
            : activity.multistep
              ? activity.multistep.conceptTitle
              : (recapPoint?.title ??
                (isExplainQuestion ? 'Explain it in your own words' : undefined))
        }
      />
      {multistepContext}
      {explainRun ? (
        <LessonSteps
          state={explainRun}
          viewingPastStep={Boolean(recapPoint)}
          viewingPointId={recapPoint?.id ?? null}
          currentPointId={explainRun.currentPointId ?? undefined}
          viewStep={(pointId) => {
            const pointIndex = explainRun.points.findIndex(
              (point) => point.id === pointId && point.status === 'passed',
            );
            if (pointIndex < 0) return;
            navigateToLessonStep(String(pointIndex + 1));
            window.scrollTo({ top: 0 });
          }}
          returnToCurrentStep={() => {
            navigateToLessonStep('explain');
            window.scrollTo({ top: 0 });
          }}
          viewExplain={() => {
            navigateToLessonStep('explain');
          }}
          viewQuiz={() => {
            navigateToLessonStep('quiz');
          }}
          activeStage={step === 'explain' || step === 'quiz' ? step : 'step'}
          explain="current"
        />
      ) : null}
      {recapPoint ? (
        <section data-testid="explain-step-recap" className="space-y-4">
          <Button
            type="button"
            onClick={() => {
              navigateToLessonStep('explain');
              window.scrollTo({ top: 0 });
            }}
          >
            Back to Explain it
          </Button>
          <div data-testid="lesson-step-content" className="space-y-4">
            {recapPoint.tldr ? <LessonBlock kind="tldr" md={recapPoint.tldr} /> : null}
            <LessonMarkdown>{recapPoint.explain}</LessonMarkdown>
            <LessonBlock kind="worked" md={recapPoint.worked} />
          </div>
        </section>
      ) : null}
      <div ref={questionFrame} hidden={Boolean(recapPoint)} className="space-y-6">
        {progressError ? (
          <p role="alert" className="text-sm text-destructive">
            {progressError}
          </p>
        ) : null}
        {exerciseId && exerciseQuery.isPending ? (
          <Card
            data-testid="question-loading"
            role="status"
            aria-label="Loading question"
            aria-busy="true"
            style={{ minHeight: questionMinHeight }}
          >
            <CardContent className="flex flex-1 flex-col gap-5">
              <QuestionProgress states={questionStates} itemLabel={questionProgressLabel} />
              <div className="flex flex-1 items-center justify-center py-6">
                <ThinkingIndicator />
              </div>
            </CardContent>
          </Card>
        ) : exerciseQuery.data ? (
          <Card
            data-testid="session-exercise"
            data-exercise-container=""
            style={{ minHeight: questionMinHeight }}
          >
            <CardContent ref={questionContent} className="space-y-5">
              <QuestionProgress states={questionStates} itemLabel={questionProgressLabel} />
              {isMixedReview ? (
                <p className="text-sm text-muted-foreground">
                  From:{' '}
                  {
                    headerTopics.find((topic) => topic.conceptId === exerciseQuery.data?.concept)
                      ?.title
                  }
                </p>
              ) : null}
              <div data-testid="exercise-prompt">
                <Markdown>{exerciseQuery.data.prompt}</Markdown>
              </div>
              <ExerciseForm
                key={`${activity.id}:${exerciseId}`}
                exercise={exerciseQuery.data}
                onSubmit={submitAnswer}
                timerResetKey={Number(currentResult?.attemptNo ?? 0)}
                restartTimerOnInteraction={currentResult?.retryAllowed === true}
                autoFocus={currentResult?.retryAllowed !== true}
                explainStep={
                  currentResult?.status === 'self_check_required' ? 'self-check' : 'answer'
                }
                readOnlyAnswer={
                  typeof currentResult?.yourAnswer === 'string'
                    ? currentResult.yourAnswer
                    : undefined
                }
                submittedAnswer={currentResult?.yourAnswer}
                answerOptions={currentResult?.answerOptions as AnswerOptions | undefined}
                locked={!canSubmitAnswer && currentResult?.status !== 'invalid'}
                submitLabel={submitLabel}
                primaryAction={
                  !canSubmitAnswer
                    ? {
                        label: 'Continue',
                        onClick: () => void continueNext(),
                        loading: continuing,
                        disabled: Boolean(recapPoint),
                      }
                    : undefined
                }
                loading={submittingAnswer}
                disabled={Boolean(recapPoint)}
                actions={helpActions}
              />
              {submitError ? (
                <p role="alert" className="text-sm text-destructive">
                  {submitError}
                </p>
              ) : null}
              {currentResult && currentResult.status !== 'invalid' ? (
                <FeedbackPanel
                  result={currentResult}
                  slowTargetSeconds={
                    (activity.kind === 'review' || activity.kind === 'multistep') &&
                    typeof currentResult.durationMs === 'number' &&
                    typeof exerciseQuery.data.target_seconds === 'number' &&
                    currentResult.durationMs > exerciseQuery.data.target_seconds * 1000
                      ? exerciseQuery.data.target_seconds
                      : undefined
                  }
                  hideAnswerLines={['mc', 'debug', 'explain'].includes(exerciseQuery.data.type)}
                />
              ) : null}
              {isFinalRetryResult(currentResult) ? <FinalRetryNote /> : null}
              {currentResult?.status === 'invalid' ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    <Markdown inline>{String(currentResult.feedback)}</Markdown>
                  </AlertDescription>
                </Alert>
              ) : null}
              {hints.length || tutorUnavailable ? (
                <div className="space-y-3">
                  {hints.map((hint) => (
                    <div key={hint.level} className="rounded-lg bg-muted p-4 text-sm">
                      <p className="font-medium">
                        {hint.revealedSolution ? 'Solution' : `Hint ${hint.level}`}
                      </p>
                      <Markdown
                        renderCodeBlock={
                          hint.revealedSolution ? undefined : renderTutorSvgCodeBlock
                        }
                      >
                        {hint.text}
                      </Markdown>
                    </div>
                  ))}
                  {tutorUnavailable ? (
                    <p className="text-xs text-muted-foreground">Tutor unavailable right now.</p>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : !exerciseId ? (
          <Card>
            <CardContent className="space-y-4">
              <h2 className="text-lg font-semibold capitalize">
                {activity.kind === 'lab'
                  ? (labProjectQuery.data?.project.title ?? 'Project')
                  : activity.kind.replace('_', ' ')}
              </h2>
              <p className="max-w-[70ch] text-sm leading-6 text-muted-foreground">
                {activity.kind === 'lab'
                  ? labProjectQuery.data?.latestSubmission
                    ? `${
                        labProjectQuery.data.latestSubmission.results.tests.filter(
                          (test) => test.passed,
                        ).length
                      } of ${labProjectQuery.data.checksTotal} checks passed`
                    : 'Not started'
                  : activity.kind === 'teachback'
                    ? 'Summarize the main idea from memory before continuing.'
                    : activity.kind === 'reflect'
                      ? 'Take a moment to reflect on what you learned and what remains unclear.'
                      : 'No eligible exercise is available for this activity yet.'}
              </p>
              {activity.kind === 'lab' &&
              activity.projectId &&
              labProjectQuery.data?.project.status === 'authored' &&
              labProjectQuery.data.checksTotal > 0 ? (
                <Button variant="outline" asChild>
                  <Link to="/projects/$projectId" params={{ projectId: activity.projectId }}>
                    Open project
                  </Link>
                </Button>
              ) : null}
              <Button type="button" onClick={completeActivity} loading={continuing}>
                {activity.kind === 'lab' ? 'Done for today' : 'Continue'}
              </Button>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </section>
  );
}
