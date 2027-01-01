import type { EngineResult } from '@open-academy/engine';
import { reviewInstruction } from '../review-summary.js';
import type { ReviewFilters } from './review-items.js';
import { firstStep } from './starter-guidance.js';
import { presentQuiz, type StudyAccess, sessionTurn } from './study-activity.js';
import { applyUnstartedStudy } from './unstarted-study.js';

const ok = (body: unknown): EngineResult => ({ status: 200, body });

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
        resume: selectedSessionId ? { sessionId: selectedSessionId } : 'continue',
      });
  return resumeStudy(access, started, present);

  async function present(started: EngineResult) {
    const {
      id: sessionId,
      reviewActivityId,
      continuation,
    } = started.body as {
      id: string;
      reviewActivityId?: string;
      continuation?: 'yesterday' | 'earlier' | 'carried';
    };
    const turn = await sessionTurn(learner, sessionId, { reviewActivityId, lessonMode });
    if (turn.status >= 400 || reviewNow) return turn;
    const body = turn.body as { activityId?: string; kind?: string };
    if (!body?.activityId) return turn;
    const subject = body.kind === 'review' ? 'review' : 'session';
    const resumeMessage =
      continuation === 'carried'
        ? 'Your new session starts with the unfinished work from your last session.'
        : continuation === 'yesterday'
          ? `Picking up your unfinished ${subject} from yesterday.`
          : continuation
            ? `Picking up your unfinished ${subject}.`
            : undefined;
    return {
      ...turn,
      body: { ...body, resumeMessage, ...(await access.activityOption?.(body.activityId)) },
    };
  }
}

async function resumeStudy(
  access: StudyAccess,
  started: EngineResult,
  present: (session: EngineResult) => Promise<EngineResult>,
): Promise<EngineResult> {
  if (started.status >= 400) return started;
  const { finishedSessionId, completionXp, needsPlan, empty } = started.body as {
    finishedSessionId?: string;
    completionXp?: unknown;
    needsPlan?: boolean;
    empty?: boolean;
  };
  if (!needsPlan && !empty) return present(started);
  if (completionXp)
    return {
      status: 200,
      body: {
        stage: 'session_complete',
        sessionId: finishedSessionId,
        xp: completionXp,
        next: 'end_session',
      },
    };

  const learner = access.learner();
  // A failed summary read must not strand a learner after the close has committed.
  const summary = await access.reviews?.read(false).catch(() => undefined);
  const handoff = (next: string, args: unknown, nextStep: string): EngineResult => ({
    status: 200,
    body: { stage: 'study_next', next, arguments: args, nextStep },
  });
  async function continueStudy(): Promise<EngineResult> {
    if (summary?.due && summary.next && summary.next !== 'get_next_activity')
      return handoff(summary.next, summary.arguments, summary.message);
    const reviewTopicId =
      summary?.due && summary.arguments && 'reviewTopicId' in summary.arguments
        ? summary.arguments.reviewTopicId
        : undefined;
    if (reviewTopicId) {
      const saved = await access.reviewItems?.next(undefined, reviewTopicId);
      if (saved && saved.status < 400) return saved;
    }
    const planned = empty
      ? started
      : await learner.createSession({ body: { reviewTopicId }, resume: true });
    if (planned.status >= 400) return planned;
    if (!(planned.body as { empty?: boolean }).empty) return present(planned);
    const card = await access.reviewItems?.next();
    if (card && (card.body as { stage?: string }).stage !== 'reviews_paused') return card;
    return applyUnstartedStudy(learner, 'activity', handoff('get_started', {}, firstStep), access);
  }
  const turn = await continueStudy();
  return summary && (finishedSessionId || summary.due) && turn.status < 400
    ? {
        ...turn,
        body: {
          ...(turn.body as object),
          reviewSummary: summary,
          reviewInstruction,
        },
      }
    : turn;
}
