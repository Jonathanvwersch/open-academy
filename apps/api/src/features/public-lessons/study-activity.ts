import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type { LessonRunPayload, QuizPayload, SessionPayload } from '@open-academy/engine/api';
import { lessonQuizTurn } from './lesson-quiz-turn.js';
import { tutoring } from './tutoring.js';

export type StudyAccess = {
  learner: () => EngineLearner;
  activeQuiz: () => Promise<string | undefined>;
  readPaperPage: (paperId: string, page: number) => Promise<EngineResult>;
};
const ok = (body: unknown): EngineResult => ({ status: 200, body });

export function endedSession(sessionId: string, session: SessionPayload): EngineResult | undefined {
  if (session.status !== 'completed' && session.status !== 'abandoned') return;
  const topicId = session.resumeTopicId;
  return ok({
    stage: 'session_ended',
    sessionId,
    status: session.status,
    next: topicId ? 'study_topic' : 'next_activity',
    arguments: topicId ? { topicId } : {},
    instructions: topicId
      ? 'When the learner wants to resume this lesson, call study_topic with the returned arguments. It opens the topic at its saved progress.'
      : 'The source session has ended. When the learner wants to keep studying, call next_activity without a session ID for their current work.',
  });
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
          tutoring: tutoring('timed_quiz'),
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
            reviewTool: 'review_timed_quiz',
            instructions:
              'This quiz is already graded. If the learner wants to discuss their answers, use review_timed_quiz with this quiz ID.',
          }
        : { next: 'finish_timed_quiz' }),
  });
}

export async function nextActivity(
  access: StudyAccess,
  selectedSessionId?: string,
  lessonMode: 'teach' | 'check' = 'teach',
  reviewNow = false,
): Promise<EngineResult> {
  const learner = access.learner();
  const quizId = await access.activeQuiz();
  if (quizId && !selectedSessionId) {
    const quiz = await presentQuiz(learner.timedQuiz({ quizId }));
    return quiz.status >= 400 ? quiz : ok({ stage: 'timed_quiz', quizId, quiz: quiz.body });
  }
  const started = selectedSessionId
    ? ok({ id: selectedSessionId })
    : await learner.createSession({
        body: reviewNow ? { requestedReviews: true } : {},
        resume: true,
      });
  if (started.status >= 400) return started;
  const sessionId = (started.body as { id: string }).id;
  const state = await learner.session({ sessionId });
  if (state.status >= 400) return state;
  const session = state.body as SessionPayload;
  const ended = endedSession(sessionId, session);
  if (ended) return ended;
  const currentId = (reviewNow && session.current.deferredReviewId) || session.current.activityId;
  const activity = session.activities.find((row) => row.id === currentId);
  if (
    reviewNow &&
    !session.current.deferredReviewId &&
    !['review', 'multistep'].includes(activity?.kind ?? '')
  ) {
    const review = await learner.createSession({ body: { requestedReviews: true } });
    if (review.status >= 400) return review;
    return nextActivity(access, (review.body as { id: string }).id, lessonMode);
  }
  if (!activity && session.current.deferredReviewId)
    return ok({
      stage: 'reviews_paused',
      sessionId,
      next: 'next_activity',
      instructions:
        'The remaining reviews are paused. Offer to study another topic or stop here. Set reviewNow only if the learner asks to review now.',
    });
  if (!activity)
    return ok({ stage: 'session_complete', sessionId, xp: session.xp, next: 'end_session' });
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
      : ok({ ...ref, stage: 'lesson_completed', activityCompleted: true, next: 'next_activity' });
  }
  if (activity.kind === 'mixed_quiz') {
    return ok({
      ...ref,
      stage: 'timed_quiz_offer',
      tutoring: tutoring('timed_quiz'),
      plannedMinutes: activity.plannedMinutes,
      next: 'start_timed_quiz',
      instructions:
        'Tell the learner the time allowance and wait for them to say they are ready. The timer has not started.',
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
      const stepProgress = run.points.find(({ id }) => id === question.knowledgePointId);
      const point = run.currentPoint;
      const teaching = point && { id: point.id, title: point.title };
      if (lessonMode === 'teach' && !run.pendingPracticeProblem)
        return ok({
          ...ref,
          stage: 'lesson_walkthrough',
          teaching,
          stepProgress,
          next: 'current_lesson',
        });

      return ok({
        ...ref,
        stage: 'lesson_question',
        questionType: run.pendingPracticeProblem
          ? 'extra_practice'
          : run.pendingProblem?.applicationCheck
            ? 'application_check'
            : 'step_check',
        stepProgress,
        tutoring: tutoring('lesson'),
        teaching,
        submissionHeld: question.mcpSubmissionHeld ?? false,
        question: question.exercise,
        target: { kind: 'lesson', activityId, conceptId, problemId: question.id },
        next: 'submit_answer',
      });
    }
    const current = run.quiz.current;
    if (current) return ok({ ...ref, ...lessonQuizTurn(current, { activityId, conceptId }) });
    if (
      run.status === 'completed' &&
      activity.exerciseIds.every((id) => activity.progress.completedExerciseIds?.includes(id))
    )
      return completeSavedLesson();
    if (run.status === 'needs_retry' || run.quiz.reviewRequired.length)
      return ok({
        ...ref,
        stage: 'lesson_review',
        retry: run.retry,
        steps: run.quiz.reviewRequired,
        points: run.points,
        next: run.quiz.reviewRequired.length ? 'practice_lesson_step' : 'advance_activity',
      });
    if (
      run.status === 'quiz' &&
      (activity.progress.finalQuestionContinued || !activity.exerciseIds.length)
    )
      return ok({
        ...ref,
        stage: 'lesson_quiz_ready',
        questions: run.quiz.questionCount,
        next: 'start_lesson_quiz',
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
    const exercise = await learner.exercise({ id: activity.exerciseId });
    const explainIt =
      activity.kind === 'learn' &&
      activity.progress.lessonRunnerContinued &&
      (exercise.body as { type?: string } | null)?.type === 'explain';
    const mode =
      activity.kind === 'quick_check'
        ? 'assessment'
        : ['review', 'multistep'].includes(activity.kind)
          ? 'review'
          : 'practice';
    return exercise.status >= 400
      ? exercise
      : ok({
          ...ref,
          stage: explainIt ? 'explain_it' : 'question',
          tutoring: tutoring(explainIt ? 'explain_it' : mode),
          context: activity.multistep,
          question: exercise.body,
          target: {
            ...(explainIt ? { kind: 'explain_it', sessionId } : { kind: 'exercise', mode }),
            activityId,
            exerciseId: activity.exerciseId,
            expectedAttempt:
              activity.lastAttempt?.exerciseId === activity.exerciseId
                ? (activity.lastAttempt.attemptNo ?? 0) + 1
                : 1,
          },
          next: 'submit_answer',
        });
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
