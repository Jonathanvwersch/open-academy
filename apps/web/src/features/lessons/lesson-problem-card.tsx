import type { LessonRunPayload } from '@open-academy/engine/api';
import type { RefObject } from 'react';
import { Card, CardContent } from '../../components/ui/card.js';
import { ExerciseForm } from '../exercises/exercise-form.js';
import { FeedbackPanel, FinalRetryNote, isFinalRetryResult } from '../exercises/feedback-panel.js';
import { TutorLauncher } from '../tutor/tutor-sidebar.js';
import { LessonMarkdown as Markdown } from './lesson-markdown.js';
import { StepProgress } from './step-progress.js';

type LessonRunState = NonNullable<LessonRunPayload['run']>;
type LessonProblem =
  | NonNullable<LessonRunState['pendingProblem']>
  | NonNullable<LessonRunState['lastAnsweredProblem']>;

export function problemLabel(problem: { position: number }) {
  return `Question ${problem.position}`;
}

export function PracticeProblemCard({
  warmup,
  shownProblem,
  pointStatus,
  state,
  conceptId,
  activityId,
  tutorEnabled,
  practicePointId,
  practiceRetryAllowed,
  hasPracticeResult,
  showingAnswer,
  doneReviewQuestions,
  totalReviewQuestions,
  busy,
  busyAction,
  onSubmit,
  onContinueQuizWarmup,
  onStartPractice,
}: {
  warmup: boolean;
  shownProblem: LessonProblem;
  pointStatus: LessonRunState['points'][number] | undefined;
  state: LessonRunState;
  conceptId: string;
  activityId: string;
  tutorEnabled: boolean;
  practicePointId: string | null;
  practiceRetryAllowed: boolean;
  hasPracticeResult: boolean;
  showingAnswer: boolean;
  doneReviewQuestions: number;
  totalReviewQuestions: number;
  busy: boolean;
  busyAction: 'submit' | 'next' | 'continue' | null;
  onSubmit: (answer: unknown, durationMs: number) => Promise<void>;
  onContinueQuizWarmup: () => void;
  onStartPractice: (pointId: string) => void;
}) {
  return (
    <Card data-testid="lesson-problem" data-exercise-container="" data-problem-id={shownProblem.id}>
      <CardContent className="space-y-5">
        {!warmup ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-medium">{problemLabel(shownProblem)}</h3>
            <StepProgress point={pointStatus} />
          </div>
        ) : null}
        <div data-testid="lesson-problem-prompt">
          <Markdown>{shownProblem.exercise.prompt}</Markdown>
        </div>
        <ExerciseForm
          key={shownProblem.id}
          exercise={shownProblem.exercise}
          onSubmit={onSubmit}
          timerResetKey={state.lastAnsweredProblem?.result.attemptNo ?? 0}
          restartTimerOnInteraction={practiceRetryAllowed}
          autoFocus={!practiceRetryAllowed}
          loading={busyAction === 'submit'}
          disabled={busy && busyAction !== 'submit'}
          locked={showingAnswer}
          submittedAnswer={showingAnswer ? state.lastAnsweredProblem?.result.yourAnswer : undefined}
          answerOptions={
            showingAnswer ? state.lastAnsweredProblem?.result.answerOptions : undefined
          }
          submitLabel={practiceRetryAllowed ? 'Try again' : 'Submit answer'}
          actions={
            !warmup && !showingAnswer && tutorEnabled ? (
              <TutorLauncher
                context={{
                  conceptId,
                  activityId,
                  lessonProblemId: shownProblem.id,
                  allowed: true,
                  enabled: tutorEnabled,
                }}
              />
            ) : null
          }
          primaryAction={
            showingAnswer
              ? {
                  label: warmup
                    ? doneReviewQuestions >= totalReviewQuestions
                      ? 'Start the retake'
                      : 'Next'
                    : 'Another question',
                  onClick: () =>
                    warmup
                      ? onContinueQuizWarmup()
                      : onStartPractice(practicePointId ?? shownProblem.knowledgePointId),
                  loading: busy,
                  disabled: busy,
                }
              : undefined
          }
        />
        {hasPracticeResult && state.lastAnsweredProblem ? (
          <>
            <FeedbackPanel
              result={state.lastAnsweredProblem.result}
              hideAnswerLines={['mc', 'debug', 'explain'].includes(
                state.lastAnsweredProblem.exercise.type,
              )}
            />
            {isFinalRetryResult(state.lastAnsweredProblem.result) ? <FinalRetryNote /> : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function LessonProblemCard({
  shownProblem,
  pointStatus,
  state,
  conceptId,
  activityId,
  tutorEnabled,
  practiceRetryAllowed,
  showingAnswer,
  busy,
  busyAction,
  problemCardRef,
  problemPromptRef,
  stableHeightForCurrentPoint,
  onSubmit,
  onNext,
}: {
  shownProblem: LessonProblem;
  pointStatus: LessonRunState['points'][number] | undefined;
  state: LessonRunState;
  conceptId: string;
  activityId: string;
  tutorEnabled: boolean;
  practiceRetryAllowed: boolean;
  showingAnswer: boolean;
  busy: boolean;
  busyAction: 'submit' | 'next' | 'continue' | null;
  problemCardRef: RefObject<HTMLDivElement | null>;
  problemPromptRef: RefObject<HTMLDivElement | null>;
  stableHeightForCurrentPoint: { prompt: number; inputs: number } | null;
  onSubmit: (answer: unknown, durationMs: number) => Promise<void>;
  onNext: () => void;
}) {
  return (
    <div ref={problemCardRef}>
      <Card
        className="space-y-5"
        data-testid="lesson-problem"
        data-exercise-container=""
        data-problem-id={shownProblem.id}
      >
        <CardContent className="space-y-5">
          <div
            data-testid="lesson-problem-header"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <h3 className="text-sm font-medium">{problemLabel(shownProblem)}</h3>
            <StepProgress point={pointStatus} />
          </div>
          {shownProblem.applicationCheck && !showingAnswer ? (
            <p className="text-sm text-muted-foreground">
              Solve this question on your own to finish the step. If you use the tutor, you’ll get
              another try.
            </p>
          ) : null}
          <div
            ref={problemPromptRef}
            data-testid="lesson-problem-prompt"
            style={{ minHeight: stableHeightForCurrentPoint?.prompt }}
          >
            <Markdown>{shownProblem.exercise.prompt}</Markdown>
          </div>
          <ExerciseForm
            key={shownProblem.id}
            exercise={shownProblem.exercise}
            onSubmit={onSubmit}
            timerResetKey={state.lastAnsweredProblem?.result.attemptNo ?? 0}
            restartTimerOnInteraction={practiceRetryAllowed}
            autoFocus={!practiceRetryAllowed}
            loading={busyAction === 'submit'}
            disabled={busy && busyAction !== 'submit'}
            locked={showingAnswer}
            submittedAnswer={
              showingAnswer ? state.lastAnsweredProblem?.result.yourAnswer : undefined
            }
            answerOptions={
              showingAnswer ? state.lastAnsweredProblem?.result.answerOptions : undefined
            }
            submitLabel="Submit answer"
            inputAreaMinHeight={stableHeightForCurrentPoint?.inputs}
            primaryAction={
              showingAnswer
                ? {
                    label:
                      pointStatus?.status === 'passed' ? 'Continue to next step' : 'Next problem',
                    onClick: onNext,
                    loading: busyAction === 'next',
                    disabled: busy && busyAction !== 'next',
                  }
                : undefined
            }
            actions={
              tutorEnabled ? (
                <TutorLauncher
                  context={{
                    conceptId,
                    activityId,
                    lessonProblemId: shownProblem.id,
                    allowed: true,
                    enabled: tutorEnabled,
                  }}
                  greeting={
                    showingAnswer ? 'What would you like to know about this answer?' : undefined
                  }
                />
              ) : null
            }
          />
          {showingAnswer && state.lastAnsweredProblem ? (
            <>
              <FeedbackPanel
                result={state.lastAnsweredProblem.result}
                xp={pointStatus?.status === 'passed' ? pointStatus.xpEarned : undefined}
                hideAnswerLines={['mc', 'debug', 'explain'].includes(
                  state.lastAnsweredProblem.exercise.type,
                )}
              />
              {isFinalRetryResult(state.lastAnsweredProblem.result) ? <FinalRetryNote /> : null}
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
