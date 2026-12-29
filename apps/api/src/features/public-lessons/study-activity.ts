import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type {
  LessonRunPayload,
  QuizPayload,
  SessionPayload,
  TeachingMode,
} from '@open-academy/engine/api';
import { lessonQuizTurn } from './lesson-quiz-turn.js';
import type { learnerReviewItems, ReviewFilters } from './review-items.js';
import { sessionQuestionTurn } from './session-question-turn.js';
import { teachingGuidance } from './skill-map-mcp.js';
import type { learnerTopicInterests } from './topic-interests.js';
import { tutoring } from './tutoring.js';

export type DuePrivateLesson = {
  id: string;
  title: string;
  revision: number;
  dueAt: string;
  overdue: boolean;
  next: 'open_draft';
  arguments: { id: string };
};

export type ListedStudyDraft = {
  id: string;
  title: string;
  kind: string;
  revision: number;
  objective?: string | null;
  series?: { id: string; title: string; position: number } | null;
  publishedVersion?: number | null;
};

export type OpenPrivateLesson = {
  id: string;
  title: string;
  seriesId?: string;
  seriesTitle?: string;
  position?: number;
};

export type StudyAccess = {
  reviews?: import('../review-summary.js').ReviewService;
  hasHistory?: () => Promise<boolean>;
  timeZone?: string;
  resolveCourse?: (id: string) => Promise<{ courseId: string } | EngineResult>;
  activityOption?: (id: string) => Promise<{ webOption?: string }>;
  learner: () => EngineLearner;
  activeQuiz: () => Promise<string | undefined>;
  readPaperPage: (paperId: string, page: number) => Promise<EngineResult>;
  interests?: ReturnType<typeof learnerTopicInterests>;
  reviewItems?: ReturnType<typeof learnerReviewItems>;
  duePrivateLessons?: () => Promise<DuePrivateLesson[]>;
  readPrivateLesson?: (id: string) => Promise<
    | {
        title: string;
        objective: string;
        explanation: string;
        workedExample: string;
        revision: number;
      }
    | undefined
  >;
  listDrafts?: (seriesId?: string) => Promise<readonly ListedStudyDraft[]>;
  openPrivateLessons?: () => Promise<readonly OpenPrivateLesson[]>;
};
const ok = (body: unknown): EngineResult => ({ status: 200, body });

export function endedSession(sessionId: string, session: SessionPayload): EngineResult | undefined {
  if (session.status !== 'completed' && session.status !== 'abandoned') return;
  const topicId = session.resumeTopicId;
  return ok({
    stage: 'session_ended',
    sessionId,
    status: session.status,
    next: topicId ? 'study_topic' : 'get_next_activity',
    arguments: topicId ? { topicId } : {},
    instructions: topicId
      ? 'When the learner wants to resume this lesson, call study_topic with the returned arguments. It opens the topic at its saved progress.'
      : 'The source session has ended. When the learner wants to keep studying, call get_next_activity without a session ID for their current work.',
  });
}

type LessonState = NonNullable<LessonRunPayload['run']>;

export function lessonCheckTurn(
  run: LessonState,
  question: NonNullable<LessonState['pendingProblem'] | LessonState['pendingPracticeProblem']>,
  { activityId, conceptId }: { activityId: string; conceptId: string },
) {
  const point = run.currentPoint;
  return {
    activityId,
    conceptId,
    stage: 'lesson_question',
    questionNumber: run.points.findIndex((row) => row.id === question.knowledgePointId) + 1,
    totalQuestions: run.points.length,
    questionType:
      run.pendingPracticeProblem?.id === question.id
        ? 'extra_practice'
        : 'applicationCheck' in question && question.applicationCheck
          ? 'application_check'
          : 'step_check',
    stepProgress: run.points.find(({ id }) => id === question.knowledgePointId),
    tutoring: tutoring('lesson', question.exercise.type),
    teaching: point && { id: point.id, title: point.title },
    submissionHeld: question.mcpSubmissionHeld ?? false,
    question: question.exercise,
    target: { kind: 'lesson', activityId, conceptId, problemId: question.id },
    next: 'submit_answer',
  };
}

export async function presentQuiz(operation: Promise<EngineResult>): Promise<EngineResult> {
  const result = await operation;
  if (result.status >= 400) return result;
  const quiz = result.body as QuizPayload;
  return ok({
    ...quiz,
    remainingSeconds: Math.max(
      0,
      Math.ceil((Date.parse(quiz.deadline) - Date.parse(quiz.serverNow)) / 1000),
    ),
    ...(quiz.question && !quiz.expired
      ? {
          tutoring: tutoring('timed_quiz', quiz.question.exercise.type),
          target: {
            kind: 'timed_quiz',
            quizId: quiz.id,
            position: quiz.question.position,
            questionId: quiz.question.exercise.id,
          },
          next: 'submit_answer',
        }
      : quiz.result
        ? {
            reviewTool: 'review_quiz',
            instructions:
              'This quiz is already graded. If the learner wants to discuss their answers, use review_quiz with quiz.kind timed and this ID as quizId.',
          }
        : { next: 'finish_quiz', arguments: { quiz: { kind: 'timed', quizId: quiz.id } } }),
  });
}

export async function nextActivity(
  access: StudyAccess,
  selectedSessionId?: string,
  lessonMode: 'teach' | 'check' = 'teach',
  reviewNow = false,
  reviewTopicId?: string,
  filter?: ReviewFilters,
): Promise<EngineResult> {
  const learner = access.learner();
  const quizId = selectedSessionId || filter ? undefined : await access.activeQuiz();
  if (quizId) {
    const quiz = await presentQuiz(learner.timedQuiz({ quizId }));
    return quiz.status >= 400 ? quiz : ok({ stage: 'timed_quiz', quizId, quiz: quiz.body });
  }
  if (reviewNow || selectedSessionId || filter) {
    const saved = await access.reviewItems?.next(
      selectedSessionId,
      reviewTopicId,
      reviewNow,
      filter,
    );
    if (saved) return saved;
    if (filter) return ok({ stage: 'no_due_cards', next: 'list_decks' });
  }
  const started = reviewNow
    ? await learner.createSession({
        body: { requestedReviews: true, reviewFromSessionId: selectedSessionId, reviewTopicId },
      })
    : await learner.createSession({
        body: {},
        resume: selectedSessionId ? { sessionId: selectedSessionId } : true,
      });
  if (started.status >= 400) return started;
  const { id: sessionId, reviewActivityId } = started.body as {
    id: string;
    reviewActivityId?: string;
  };
  const turn = await sessionTurn(learner, sessionId, { reviewActivityId, lessonMode });
  const body = turn.body as { activityId?: string };
  if (turn.status >= 400 || !access.activityOption || !body?.activityId || reviewNow) return turn;
  return { ...turn, body: { ...body, ...(await access.activityOption(body.activityId)) } };
}

export async function sessionTurn(
  learner: EngineLearner,
  sessionId: string,
  {
    reviewActivityId,
    afterAnswerActivityId,
    lessonMode = 'teach',
  }: {
    reviewActivityId?: string;
    afterAnswerActivityId?: string;
    lessonMode?: 'teach' | 'check';
  },
): Promise<EngineResult> {
  const state = await learner.session({ sessionId });
  if (state.status >= 400) return state;
  const session = state.body as SessionPayload;
  const ended = endedSession(sessionId, session);
  if (ended && afterAnswerActivityId) {
    const { status: sessionStatus, ...turn } = ended.body as Record<string, unknown>;
    return ok({ ...turn, sessionStatus });
  }
  if (ended) return ended;
  // Explicitly requested reviews can be open alongside the scheduled activity.
  const continuing =
    afterAnswerActivityId &&
    session.activities.find(
      (row) =>
        row.id === afterAnswerActivityId &&
        (row.status === 'planned' || row.status === 'in_progress') &&
        session.current.openableIds.includes(row.id),
    );
  const currentId = reviewActivityId ?? (continuing ? continuing.id : session.current.activityId);
  const activity = session.activities.find((row) => row.id === currentId);
  if (!activity && session.current.deferredReviewId)
    return ok({
      stage: 'reviews_paused',
      sessionId,
      next: 'get_next_activity',
      instructions:
        'The remaining reviews are paused. Offer to search for another topic with list_lessons or stop here. Set reviewNow only if the learner asks to review now.',
    });
  if (!activity)
    return ok({ stage: 'session_complete', sessionId, xp: session.xp, next: 'end_session' });
  // Crossing into a different workflow can start a lesson or advance a saved final.
  // Let its own entry point handle that transition after returning the grade.
  if (
    afterAnswerActivityId &&
    (activity.kind === 'mixed_quiz' ||
      !activity.exerciseId ||
      (activity.kind === 'learn' &&
        (activity.id !== afterAnswerActivityId ||
          activity.lessonRunner ||
          session.current.completedFinalId === activity.id ||
          (!activity.progress.lessonViewed && !activity.progress.lessonRunnerContinued))))
  ) {
    return ok({ sessionId, next: 'get_next_activity', arguments: { sessionId } });
  }
  const activityId = activity.id;
  const conceptId = activity.conceptId;
  const ref = {
    sessionId,
    activityId,
    conceptId,
    title: activity.conceptTitle,
    kind: activity.kind,
  };
  async function completeSavedLesson() {
    const result = await learner.continueActivity({
      sessionId,
      activityId,
      body: { after: 'lesson_complete' },
    });
    return result.status >= 400
      ? result
      : ok({
          ...ref,
          stage: 'lesson_completed',
          activityCompleted: true,
          next: 'get_next_activity',
        });
  }
  if (activity.kind === 'mixed_quiz') {
    return ok({
      ...ref,
      stage: 'timed_quiz_offer',
      tutoring: tutoring('timed_quiz'),
      plannedMinutes: activity.plannedMinutes,
      next: 'start_quiz',
      instructions:
        'Tell the learner the time allowance and wait for them to say they are ready. The timer has not started. Only then call start_quiz with quiz.kind timed, sessionId, activityId and confirmed set to true.',
    });
  }
  if (conceptId && activity.lessonRunner) {
    const lesson = await learner.startLessonRun({
      conceptId,
      body: { activityId, reconcileProgress: true },
    });
    if (lesson.status >= 400) return lesson;
    const { run } = lesson.body as LessonRunPayload;
    if (!run) return { status: 409, body: { error: 'Lesson could not be started.' } };
    const question = run.pendingPracticeProblem ?? run.pendingProblem;
    if (question) {
      const check = lessonCheckTurn(run, question, { activityId, conceptId });
      if (lessonMode === 'teach' && !run.pendingPracticeProblem)
        return ok({
          ...ref,
          ...(await topicTeaching(learner, conceptId)),
          stage: 'lesson_walkthrough',
          teaching: check.teaching,
          stepProgress: check.stepProgress,
          next: 'get_current_lesson',
        });
      return ok({ ...ref, ...check });
    }
    const current = run.quiz.current;
    if (current) return ok({ ...ref, ...lessonQuizTurn(current, { activityId, conceptId }) });
    if (
      run.status === 'completed' &&
      activity.exerciseIds.every((id) => activity.progress.completedExerciseIds?.includes(id))
    )
      return completeSavedLesson();
    const remaining = run.quiz.reviewRequired.filter((step) => step.answered < step.needed);
    if (run.status === 'needs_retry' || remaining.length)
      return ok({
        ...ref,
        stage: 'lesson_review',
        retry: run.retry,
        steps: remaining,
        points: run.points,
        next: remaining.length ? 'practice_lesson_step' : 'advance_activity',
      });
    if (
      run.status === 'quiz' &&
      (activity.progress.finalQuestionContinued || !activity.exerciseIds.length)
    )
      return ok({
        ...ref,
        stage: 'lesson_quiz_ready',
        questions: run.quiz.questionCount,
        next: 'start_quiz',
        arguments: { quiz: { kind: 'lesson', conceptId, activityId } },
      });
    return ok({
      ...ref,
      stage: run.status === 'quiz' ? 'explain_it_ready' : 'lesson_step_finished',
      result: run.quiz.last,
      next: 'advance_activity',
      action: 'continue',
    });
  }
  if (session.current.completedFinalId === activityId) {
    if (conceptId && !activity.lessonQuiz) {
      const saved = await learner.lessonRun({ conceptId, activityId });
      if (saved.status < 400 && (saved.body as LessonRunPayload).run?.status === 'completed')
        return completeSavedLesson();
    }
    return ok({
      ...ref,
      stage: 'final_answer_saved',
      feedback: activity.lastAttempt,
      next: 'advance_activity',
      action: 'after_final',
    });
  }
  if (
    activity.kind === 'learn' &&
    conceptId &&
    !activity.progress.lessonViewed &&
    !activity.progress.lessonRunnerContinued
  ) {
    const lesson = await learner.lesson({ conceptId });
    return lesson.status >= 400
      ? lesson
      : ok({
          ...ref,
          stage: 'read',
          tutoring: tutoring('lesson'),
          lesson: lesson.body,
          next: 'advance_activity',
          action: 'read',
        });
  }
  if (activity.exerciseId) {
    // Quiz follow-ups can have one question per review activity. Keep a single
    // preview across those activities and let the save confirm the new target.
    const nextPlanned =
      session.quizFollowUp &&
      activity.kind === 'review' &&
      activity.id === session.current.activityId &&
      !session.activities.some((row) => row.id !== activity.id && row.status === 'in_progress')
        ? session.activities
            .filter((row) => row.id !== activity.id && row.status === 'planned')
            .sort((left, right) => left.idx - right.idx)[0]
        : undefined;
    return sessionQuestionTurn(
      learner,
      sessionId,
      activity,
      activity.exerciseId,
      nextPlanned?.kind === 'review' ? nextPlanned : undefined,
    );
  }
  if (activity.kind === 'paper')
    return ok({
      ...ref,
      stage: 'paper',
      papers: (await learner.papers()).body,
      next: 'read_paper',
    });
  if (activity.kind === 'lab' && activity.projectId)
    return ok({
      ...ref,
      stage: 'lab',
      projectId: activity.projectId,
      project: (await learner.project({ id: activity.projectId })).body,
      next: 'submit_project',
    });
  return ok({ ...ref, stage: 'activity', next: 'advance_activity', action: 'complete' });
}

async function topicTeaching(learner: EngineLearner, conceptId: string) {
  try {
    const result = await learner.readSkillMap({});
    if (result.status >= 400 || !result.body || typeof result.body !== 'object') return {};
    const skills = (
      result.body as {
        skills?: Array<{
          id: string;
          topicId?: string;
          level: number | null;
          teachingMode?: TeachingMode;
        }>;
      }
    ).skills;
    const skill = skills?.find((item) => item.topicId === conceptId || item.id === conceptId);
    if (!skill?.teachingMode) return {};
    return {
      skillLevel: skill.level,
      teachingMode: skill.teachingMode,
      teachingGuidance: teachingGuidance[skill.teachingMode],
    };
  } catch {
    return {};
  }
}
