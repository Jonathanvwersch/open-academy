import type { EngineLearner } from '@open-academy/engine';
import { z } from 'zod';
import { idempotentUpdate, read, update } from '../mcp-tool-annotations.js';
import { presentLessonQuiz } from './lesson-quiz-turn.js';
import { presentLessonQuizPass } from './quiz-pass-handoff.js';
import { lessonSelector } from './read-public-lesson.js';
import { presentQuiz } from './study-activity.js';
import type { studyTool } from './study-tool-registry.js';

const conceptId = lessonSelector.describe('Exact conceptId from the lesson activity.');
const activityId = z
  .uuid()
  .describe('Activity ID from get_next_activity for this offer or lesson.');
const quizId = z.uuid().describe('Timed attempt ID returned as id by start_quiz.');
const confirmed = z
  .literal(true)
  .describe('Required after explaining the time limit and receiving explicit readiness.');
const lesson = z.strictObject({ conceptId, activityId });
const timed = z.strictObject({ quizId });
const offer = z.strictObject({
  sessionId: z.uuid().describe('Session ID from the same timed_quiz_offer as activityId.'),
  activityId,
  confirmed,
});
const retake = timed.extend({ confirmed });
const lessonReview = z.strictObject({
  conceptId,
  attemptId: z.uuid().describe('Passed quizAttemptId or run.quiz.last.attemptId from finish_quiz.'),
});
const timedReview = z.strictObject({
  quizId: quizId.optional().describe('Timed attempt ID. Omit for the latest graded timed quiz.'),
});
const lessonRef = lesson.extend({ kind: z.literal('lesson') });
const timedRef = timed.extend({ kind: z.literal('timed') });
const existing = z.strictObject({
  quiz: z
    .discriminatedUnion('kind', [lessonRef, timedRef])
    .describe('Use lesson with conceptId and activityId or timed with quizId, including retakes.'),
});

function startLesson(l: EngineLearner, { conceptId, activityId }: z.infer<typeof lesson>) {
  return presentLessonQuiz(
    l.startLessonQuiz({ conceptId, body: { activityId, requireExplainIt: true } }),
    { conceptId, activityId },
  );
}
function startTimed(l: EngineLearner, { sessionId, activityId }: z.infer<typeof offer>) {
  return presentQuiz(l.startTimedQuiz({ body: { sessionId, activityId } }));
}
function retry(l: EngineLearner, { quizId }: z.infer<typeof retake>) {
  return presentQuiz(l.retakeTimedQuiz({ quizId }));
}
function status(l: EngineLearner, { quizId }: z.infer<typeof timed>) {
  return presentQuiz(l.timedQuiz({ quizId }));
}
async function finishLesson(l: EngineLearner, { conceptId, activityId }: z.infer<typeof lesson>) {
  return presentLessonQuizPass(
    l,
    await l.submitLessonQuiz({ conceptId, body: { activityId, completeActivity: true } }),
  );
}
function finishTimed(l: EngineLearner, { quizId }: z.infer<typeof timed>) {
  return presentQuiz(l.finalizeTimedQuiz({ quizId }));
}
function reviewLesson(l: EngineLearner, { conceptId, attemptId }: z.infer<typeof lessonReview>) {
  return l.lessonQuizReview({ conceptId, attemptId });
}
function reviewTimed(l: EngineLearner, { quizId }: z.infer<typeof timedReview>) {
  return l.timedQuizReview({ quizId });
}

export function registerQuizTools(tool: ReturnType<typeof studyTool>) {
  tool(
    'start_quiz',
    'Start or resume a quiz',
    'Use when get_next_activity offers lesson_quiz_ready or timed_quiz_offer, or a graded timed result has retake.eligible. For timed starts and retakes explain the allowance and set confirmed only after the learner explicitly says they are ready. The clock starts immediately. Reopening preserves the deadline. Returns the active question and target, lesson state or saved timed result. Do not use when checking an existing attempt. Use get_quiz_status.',
    z.strictObject({
      quiz: z
        .discriminatedUnion('kind', [
          lessonRef,
          offer.extend({ kind: z.literal('timed') }),
          retake.extend({ kind: z.literal('retake') }),
        ])
        .describe(
          'Choose lesson after all steps and required Explain it, timed for an offer or retake with the original eligible quizId after follow-up reviews.',
        ),
    }),
    idempotentUpdate,
    (l, { quiz }) =>
      quiz.kind === 'lesson'
        ? startLesson(l, quiz)
        : quiz.kind === 'timed'
          ? startTimed(l, quiz)
          : retry(l, quiz),
  );
  tool(
    'get_quiz_status',
    'Check a quiz in progress',
    'Use when resuming an existing quiz or checking unanswered items. Returns lesson state or the current question, target and unanswered count. For a live lesson, compare quizAttemptId with the intended attempt before grading. Timed attempts include server time, deadline, remaining seconds and any final result. Loading may replace stale items but never starts or extends a timer. Do not use when seeking graded solutions. Use review_quiz.',
    existing,
    idempotentUpdate,
    (l, { quiz }) => {
      if (quiz.kind === 'timed') return status(l, quiz);
      const { conceptId, activityId } = quiz;
      return presentLessonQuiz(l.lessonRun({ conceptId, activityId }), { conceptId, activityId });
    },
  );
  tool(
    'finish_quiz',
    'Grade a quiz',
    'Use when all answers are saved or a timed deadline has passed. Before expiry, unanswered questions block finishing. At expiry they count as incorrect. Lesson answers remain editable until grading. This grades the latest lesson attempt. If quizAttemptId changed, confirm the new attempt with the learner first. After a pass, announce progression only if activityCompleted is true. Otherwise resume the original activity with get_next_activity and its sessionId. Returns the lesson run with score and XP or the timed result with follow-up topics and retake eligibility. Do not use when checking readiness. Use get_quiz_status.',
    existing,
    update,
    (l, { quiz }) => (quiz.kind === 'lesson' ? finishLesson(l, quiz) : finishTimed(l, quiz)),
  );
  tool(
    'review_quiz',
    'Review graded answers',
    'Use when discussing a passed lesson quiz or a graded timed attempt. Returns answered questions, learner answers, correct answers and solutions, plus the unanswered count for timed quizzes. Do not use when a quiz is live. Use get_quiz_status. For failed lessons use practice_lesson_step.',
    z.strictObject({
      quiz: z
        .discriminatedUnion('kind', [
          lessonReview.extend({ kind: z.literal('lesson') }),
          timedReview.extend({ kind: z.literal('timed') }),
        ])
        .describe(
          'Use lesson with the passed attemptId or timed for a graded mixed quiz or retake.',
        ),
    }),
    read,
    (l, { quiz }) => (quiz.kind === 'lesson' ? reviewLesson(l, quiz) : reviewTimed(l, quiz)),
  );

  // Preserve the original flat argument contracts and effects for clients with cached tools.
  tool(
    'start_lesson_quiz',
    'Start lesson quiz',
    'Use start_quiz.',
    lesson,
    idempotentUpdate,
    startLesson,
  );
  tool(
    'start_timed_quiz',
    'Start timed quiz',
    'Use start_quiz.',
    offer,
    idempotentUpdate,
    startTimed,
  );
  tool(
    'retake_timed_quiz',
    'Retake timed quiz',
    'Use start_quiz.',
    retake,
    idempotentUpdate,
    retry,
  );
  tool(
    'timed_quiz_status',
    'Check timed quiz',
    'Use get_quiz_status.',
    timed,
    idempotentUpdate,
    status,
  );
  tool('finish_lesson_quiz', 'Grade lesson quiz', 'Use finish_quiz.', lesson, update, finishLesson);
  tool(
    'finish_timed_quiz',
    'Grade timed quiz',
    'Use finish_quiz.',
    timed,
    idempotentUpdate,
    finishTimed,
  );
  tool(
    'review_lesson_quiz',
    'Review lesson quiz',
    'Use review_quiz.',
    lessonReview,
    read,
    reviewLesson,
  );
  tool(
    'review_timed_quiz',
    'Review timed quiz',
    'Use review_quiz.',
    timedReview,
    read,
    reviewTimed,
  );
}
