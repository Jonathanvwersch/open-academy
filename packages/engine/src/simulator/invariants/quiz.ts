import type { Card } from 'ts-fsrs';
import { createEmptyCard, fsrs, generatorParameters, Rating } from 'ts-fsrs';
import type { TodayPayload } from '../../api/sessions.js';
import type { ImplicitRepetitionTraceEvent } from '../../memory/mastery-service.js';
import { QUIZ_XP_INTERVAL, QUIZ_XP_WINDOW } from '../../quizzes/mixed-quiz.js';
import type { SimulatorAudit } from '../audit.js';
import type { ProfileSimulationReport, QuizInvariant } from '../report-types.js';
import type { ProfileRuntime, SimActivity } from '../runtime-types.js';
import { dateAfter, localDate, localTime } from '../time.js';
import { object, text } from '../value.js';
import { addViolation, markChecked } from './audit-support.js';

export function quizEvidence(
  runtime: ProfileRuntime,
  day: number,
  invariant: QuizInvariant,
  evidence: Record<string, unknown>,
  violation?: string,
) {
  runtime.report.quizEvidence ??= [];
  runtime.report.quizEvidence.push({ day, invariant, evidence });
  if (evidence.applicable !== false) markChecked(runtime, invariant);
  if (violation) {
    runtime.violationEvidenceContext.quiz = evidence;
    addViolation(runtime, day, invariant, 'mixed-quiz', [], { details: violation });
    delete runtime.violationEvidenceContext.quiz;
  }
}

export async function auditQuizOffer(
  audit: SimulatorAudit,
  runtime: ProfileRuntime,
  day: number,
  userId: string,
  offer: TodayPayload['quizOffer'],
  activities: SimActivity[],
  budget: number,
) {
  const runs = await audit.timedQuizRuns(userId);
  const positions = activities.flatMap((activity, i) =>
    activity.kind === 'mixed_quiz' ? [i] : [],
  );
  const openActivities = await audit.openTimedQuizActivityIds(userId);
  const { evidence, violation } = auditP24Offer({
    offer,
    budget,
    positions,
    pendingRuns: runs.filter(({ finalizedAt }) => finalizedAt === null).length,
    pendingActivities: openActivities.length,
    completedOriginals: runs.filter(({ finalizedAt, retakeOf }) => finalizedAt && !retakeOf).length,
    previous: runtime.report.quizEvidence,
  });
  quizEvidence(runtime, day, 'P24', evidence, violation);
}

export function auditP24Offer({
  offer,
  budget,
  positions,
  pendingRuns,
  pendingActivities,
  completedOriginals,
  previous,
}: {
  offer: TodayPayload['quizOffer'];
  budget: number;
  positions: readonly number[];
  pendingRuns: number;
  pendingActivities: number;
  completedOriginals: number;
  previous?: ProfileSimulationReport['quizEvidence'];
}): { evidence: Record<string, unknown>; violation?: string } {
  const minutesFit = offer?.plannedMinutes != null && offer.plannedMinutes <= budget;
  const applicable = !!offer && (offer.xpBalance >= QUIZ_XP_INTERVAL || offer.active) && minutesFit;
  const insideXpWindow =
    offer &&
    offer.xpBalance >= QUIZ_XP_INTERVAL &&
    offer.xpBalance <= QUIZ_XP_INTERVAL + QUIZ_XP_WINDOW;
  const missedWindow =
    applicable && !offer.active && !insideXpWindow
      ? previous?.find(
          ({ invariant, evidence }) =>
            invariant === 'P24' &&
            evidence.completedOriginals === completedOriginals &&
            evidence.insideXpWindow === true &&
            evidence.applicable === true &&
            evidence.active === false &&
            Array.isArray(evidence.offerPositions) &&
            evidence.offerPositions[0] !== 0,
        )
      : undefined;
  const evidence = {
    applicable,
    xpBalance: offer?.xpBalance,
    insideXpWindow,
    plannedMinutes: offer?.plannedMinutes,
    budget,
    pendingRuns,
    pendingActivities,
    completedOriginals,
    active: offer?.active,
    missedWindowDay: missedWindow?.day,
    offerPositions: positions,
    reason: applicable
      ? undefined
      : !offer || (!offer.active && offer.xpBalance < QUIZ_XP_INTERVAL)
        ? 'below threshold'
        : offer.plannedMinutes === null
          ? 'fewer than eight eligible topics'
          : 'quiz does not fit',
  };
  const violates =
    pendingRuns > 1 ||
    pendingActivities > 1 ||
    positions.length > 1 ||
    (applicable && positions[0] !== 0) ||
    (!applicable && positions.length > 0);
  return {
    evidence,
    violation: violates
      ? 'The session did not offer exactly one fitting quiz first when eligible'
      : missedWindow
        ? `The quiz missed the 30 XP window despite a fitting opportunity on day ${missedWindow.day}`
        : undefined,
  };
}

export type P28Evidence = { successes: number; trials: number; answers: number };

export function p28Speed(evidence: P28Evidence | undefined): number {
  if (!evidence || evidence.answers <= 2) return 1;
  const delta = (evidence.successes + 1.6) / (evidence.trials + 2) - 0.8;
  const rounded = Math.round(100 * (1 + delta * (delta < 0 ? 5 / 3 : 5)));
  return Math.min(200, Math.max(50, rounded)) / 100;
}

export function p28ExpectedDue(rawDue: Date, now: Date, timeZone: string, speed: number): number {
  const midnight = localTime(dateAfter(localDate(now, timeZone), 1), timeZone, 0);
  return Math.max(
    midnight.getTime(),
    Math.min(+now + 5_184_000_000, +now + speed * (+rawDue - +now)),
  );
}

const p28InitialFsrs = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 60,
    enable_short_term: false,
    enable_fuzz: process.env.NODE_ENV !== 'test',
  }),
);

export function p28ExpectedInitialDue(
  actual: Pick<Card, 'stability' | 'difficulty'>,
  now: Date,
  timeZone: string,
  speed: number,
): number | undefined {
  // Initial ratings have distinct stability and difficulty, independent of interval scaling.
  for (const rating of [Rating.Again, Rating.Hard, Rating.Good]) {
    const { card } = p28InitialFsrs.next(createEmptyCard(now), now, rating);
    if (card.stability === actual.stability && card.difficulty === actual.difficulty) {
      return rating === Rating.Again ? undefined : p28ExpectedDue(card.due, now, timeZone, speed);
    }
  }
  return NaN;
}

export class P28Audit {
  private readonly evidence = new Map<string, P28Evidence>();
  private readonly attemptsSeen = new Set<string>();
  private readonly logsSeen = new Set<string>();
  private readonly initialCardsSeen = new Set<string>();

  speed(conceptId: string) {
    return p28Speed(this.evidence.get(conceptId));
  }

  speeds() {
    return new Map([...this.evidence.keys()].map((id) => [id, this.speed(id)]));
  }

  async audit(
    audit: SimulatorAudit,
    runtime: ProfileRuntime,
    userId: string,
    now: Date,
    timeZone: string,
    day: number,
    trace: readonly ImplicitRepetitionTraceEvent[],
  ) {
    const [newAttempts, logs, firstCards] = await Promise.all([
      audit.attemptsAt(userId, now),
      audit.timedReviewLogsAt(userId, now),
      audit.firstReviewCardsAt(userId, now),
    ]);
    for (const attempt of newAttempts) {
      if (this.attemptsSeen.has(attempt.id)) continue;
      this.attemptsSeen.add(attempt.id);
      if (
        attempt.gradedBy !== 'deterministic' ||
        attempt.tutorHelped ||
        attempt.hintsUsed !== 0 ||
        attempt.attemptNo !== 1 ||
        attempt.answer == null ||
        (typeof attempt.answer === 'string' && !attempt.answer.trim()) ||
        (Array.isArray(attempt.answer) && attempt.answer.length === 0)
      )
        continue;
      const previous = this.evidence.get(attempt.conceptId);
      this.evidence.set(attempt.conceptId, {
        successes: Math.fround((previous?.successes ?? 0) * 0.8 + Number(attempt.correct >= 1)),
        trials: Math.fround((previous?.trials ?? 0) * 0.8 + 1),
        answers: 1 + (previous?.answers ?? 0),
      });
    }
    for (const log of logs) {
      if (this.logsSeen.has(log.id)) continue;
      this.logsSeen.add(log.id);
      const rating = Number(log.rating);
      if (rating !== Rating.Good && rating !== Rating.Hard) continue;
      runtime.report.p28.successfulReviewsChecked += 1;
      markChecked(runtime, 'P28');
      const speed = this.speed(log.conceptId);
      const fsrsLog = object(log.fsrsLog);
      const effective = Date.parse(text(fsrsLog.effectiveDueAt) ?? '');
      const expected = !log.rawDueAt
        ? NaN
        : fsrsLog.source === 'mixed_quiz' && rating === Rating.Hard
          ? +now
          : p28ExpectedDue(log.rawDueAt, now, timeZone, speed);
      if (
        log.speed == null ||
        Math.abs(log.speed - speed) > 0.00001 ||
        !Number.isFinite(effective) ||
        !Number.isFinite(expected) ||
        Math.abs(expected - effective) > 1000 ||
        Math.abs(expected - +log.cardDueAt) > 1000
      ) {
        addViolation(runtime, day, 'P28', `${log.conceptId}/${log.dimension}`, [], {
          conceptId: log.conceptId,
          details: `P28(a) at ${now.toISOString()}: speed ${log.speed}, expected ${speed}; raw ${log.rawDueAt?.toISOString()}, effective ${effective}, card due ${+log.cardDueAt}, expected ${expected}`,
        });
      }
    }
    const cardsWithLogs = new Set(logs.map((log) => log.cardId));
    for (const card of firstCards) {
      if (this.initialCardsSeen.has(card.id)) continue;
      this.initialCardsSeen.add(card.id);
      if (cardsWithLogs.has(card.id)) continue;
      const actual = card.fsrs as Card;
      const speed = this.speed(card.conceptId);
      const expected = p28ExpectedInitialDue(actual, now, timeZone, speed);
      if (expected === undefined) continue;
      runtime.report.p28.initialSchedulesChecked += 1;
      markChecked(runtime, 'P28');
      const fsrsDue = +new Date(actual.due);
      if (
        !Number.isFinite(expected) ||
        !Number.isFinite(fsrsDue) ||
        Math.abs(expected - +card.dueAt) > 1000 ||
        Math.abs(expected - fsrsDue) > 1000
      ) {
        addViolation(runtime, day, 'P28', `${card.conceptId}/${card.dimension}`, [], {
          conceptId: card.conceptId,
          details: `P28(a) initial schedule at ${now.toISOString()}: speed ${speed}; card due ${card.dueAt.toISOString()}, expected ${expected}`,
        });
      }
    }
    for (const event of trace) {
      if (!event.targetConceptId || (event.rating !== Rating.Hard && event.rating !== Rating.Good))
        continue;
      runtime.report.p28.positiveTargetsChecked += 1;
      markChecked(runtime, 'P28');
      const speed = this.speed(event.targetConceptId);
      if (speed >= 1) continue;
      if (!event.applied && event.reason === 'target-speed-below-one') {
        runtime.report.p28.slowTargetsGated += 1;
      } else {
        addViolation(runtime, day, 'P28', event.targetConceptId, [], {
          conceptId: event.targetConceptId,
          evidenceConceptIds: [event.sourceConceptId],
          details: `P28(b) at ${now.toISOString()}: ${event.sourceConceptId} -> ${event.targetConceptId} has speed ${speed} (applied: ${event.applied}, reason: ${event.reason})`,
        });
      }
    }
  }
}
