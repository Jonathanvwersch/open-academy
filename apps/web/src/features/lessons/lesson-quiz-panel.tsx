import type { LessonRunPayload, QuizReviewPayload } from '@open-academy/engine/api';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { ExerciseForm } from '../exercises/exercise-form.js';
import { LessonMarkdown as Markdown } from './lesson-markdown.js';
import { QuizReview } from './quiz-review.js';

type LessonRunState = NonNullable<LessonRunPayload['run']>;
type QuizItem = NonNullable<LessonRunState['quiz']['current']>['items'][number];

export function LessonQuizPanel({
  state,
  quizItems,
  quizAttemptId,
  quizQuestionIndex,
  currentQuizItem,
  lastQuizQuestion,
  quizReview,
  missedQuizSteps,
  hasWarmupAnswers,
  finalAnswered,
  busy,
  busyAction,
  onSetQuizPosition,
  onSubmitQuizAnswer,
  onSubmitLockedQuiz,
  onCloseQuizReview,
  onShowQuizReview,
  onContinueQuizWarmup,
  onStartQuiz,
  onNext,
}: {
  state: LessonRunState;
  quizItems: QuizItem[];
  quizAttemptId: string | undefined;
  quizQuestionIndex: number;
  currentQuizItem: QuizItem | undefined;
  lastQuizQuestion: boolean;
  quizReview: QuizReviewPayload | null;
  missedQuizSteps: NonNullable<LessonRunState['quiz']['last']>['perStep'];
  hasWarmupAnswers: boolean;
  finalAnswered: boolean;
  busy: boolean;
  busyAction: 'submit' | 'next' | 'continue' | null;
  onSetQuizPosition: (position: { attemptId: string; index: number }) => void;
  onSubmitQuizAnswer: (
    itemId: string,
    answer: unknown,
    durationMs: number,
    attemptId: string,
    index: number,
    last: boolean,
  ) => void;
  onSubmitLockedQuiz: () => void;
  onCloseQuizReview: () => void;
  onShowQuizReview: (attemptId: string) => void;
  onContinueQuizWarmup: () => void;
  onStartQuiz: () => void;
  onNext: () => void;
}) {
  if (state.quiz.current) {
    return currentQuizItem?.exercise ? (
      <Card data-testid="lesson-quiz-question">
        <CardContent className="space-y-5">
          <h2 className="text-lg font-semibold">
            Question {quizQuestionIndex + 1} of {quizItems.length}
          </h2>
          <div data-testid="lesson-quiz-prompt">
            <Markdown>{currentQuizItem.exercise.prompt}</Markdown>
          </div>
          <ExerciseForm
            key={currentQuizItem.id}
            exercise={currentQuizItem.exercise}
            onSubmit={(answer, durationMs) => {
              if (!quizAttemptId || currentQuizItem.locked) return;
              onSubmitQuizAnswer(
                currentQuizItem.id,
                answer,
                durationMs,
                quizAttemptId,
                quizQuestionIndex,
                lastQuizQuestion,
              );
            }}
            loading={busyAction === 'submit'}
            disabled={busy && busyAction !== 'submit'}
            locked={currentQuizItem.locked}
            submittedAnswer={currentQuizItem.answer}
            submitLabel={lastQuizQuestion ? 'Submit quiz' : 'Next'}
            primaryAction={
              currentQuizItem.locked
                ? {
                    label: lastQuizQuestion ? 'Submit quiz' : 'Next',
                    onClick: () => {
                      if (!quizAttemptId) return;
                      if (lastQuizQuestion) {
                        onSubmitLockedQuiz();
                      } else {
                        onSetQuizPosition({
                          attemptId: quizAttemptId,
                          index: quizQuestionIndex + 1,
                        });
                      }
                    },
                    loading: busyAction === 'submit',
                    disabled: busy,
                  }
                : undefined
            }
            actions={
              quizQuestionIndex > 0 && quizAttemptId ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    onSetQuizPosition({ attemptId: quizAttemptId, index: quizQuestionIndex - 1 })
                  }
                >
                  Back
                </Button>
              ) : null
            }
          />
        </CardContent>
      </Card>
    ) : (
      <Card>
        <CardContent className="space-y-4">
          <p>
            {currentQuizItem?.answered
              ? 'This question was removed. Your answer still counts.'
              : 'No questions remain in this quiz.'}
          </p>
          {quizAttemptId && quizQuestionIndex > 0 ? (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() =>
                onSetQuizPosition({ attemptId: quizAttemptId, index: quizQuestionIndex - 1 })
              }
            >
              Back
            </Button>
          ) : null}
          {quizAttemptId && currentQuizItem && !lastQuizQuestion ? (
            <Button
              type="button"
              disabled={busy}
              onClick={() =>
                onSetQuizPosition({ attemptId: quizAttemptId, index: quizQuestionIndex + 1 })
              }
            >
              Next
            </Button>
          ) : currentQuizItem ? (
            <Button type="button" disabled={busy} onClick={onSubmitLockedQuiz}>
              Submit quiz
            </Button>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  if (quizReview) {
    return <QuizReview quizReview={quizReview} onClose={onCloseQuizReview} />;
  }

  if (state.quiz.last && !state.quiz.last.passed) {
    return (
      <Card className="border-amber-300 bg-amber-50" data-testid="lesson-quiz-results">
        <CardContent className="space-y-4 text-amber-950">
          <h2 className="text-xl font-semibold">
            Not passed · {state.quiz.last.correctCount} of {state.quiz.last.total} (you need{' '}
            {Math.ceil(state.quiz.passMark * state.quiz.last.total)})
          </h2>
          <p>You missed questions on:</p>
          <ul data-testid="quiz-missed-steps" className="list-disc space-y-1 pl-5">
            {missedQuizSteps.map((step) => (
              <li key={step.pointId}>{step.title}</li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" disabled={busy} onClick={onContinueQuizWarmup}>
              {hasWarmupAnswers ? 'Continue retry' : 'Retry'}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={onNext}>
              Do this later
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (state.status === 'completed') {
    return (
      <Card className="border-green-300 bg-green-50" data-testid="lesson-quiz-results">
        <CardContent className="space-y-4 text-green-950">
          <h2 className="text-xl font-semibold">
            {state.quiz.last?.passed
              ? `Quiz passed · ${state.quiz.last.correctCount} of ${state.quiz.last.total}`
              : 'Quiz passed'}
          </h2>
          {state.quiz.xpAwarded > 0 ? (
            <p className="text-sm opacity-70">+{state.quiz.xpAwarded} XP</p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {state.quiz.last?.passed ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  const attemptId = state.quiz.last?.attemptId;
                  if (attemptId) onShowQuizReview(attemptId);
                }}
              >
                See answers
              </Button>
            ) : (
              <div />
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={onStartQuiz}>
                Retake quiz
              </Button>
              <Button type="button" disabled={busy} onClick={onNext}>
                Continue
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (state.status === 'quiz' && !finalAnswered) {
    return (
      <Card data-testid="lesson-steps-complete">
        <CardContent className="space-y-4">
          <h2 className="text-xl font-semibold">Lesson steps complete</h2>
          <p>Continue to the Explain it self-check before the lesson quiz.</p>
          <Button
            type="button"
            loading={busyAction === 'continue'}
            disabled={busy}
            onClick={onNext}
          >
            Continue
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="lesson-quiz-intro">
      <CardContent className="space-y-4">
        <h2 className="text-xl font-semibold">Lesson quiz</h2>
        <p>
          {state.quiz.questionCount} questions from the whole lesson. You&apos;ll see your score at
          the end, not after each question. Pass with{' '}
          {Math.ceil(state.quiz.passMark * state.quiz.questionCount)} of {state.quiz.questionCount}.
        </p>
        <Button type="button" loading={busyAction === 'next'} disabled={busy} onClick={onStartQuiz}>
          {state.quiz.bestPassed ? 'Retake quiz' : 'Start quiz'}
        </Button>
      </CardContent>
    </Card>
  );
}
