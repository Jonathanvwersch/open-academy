import type { ContentIndex } from '../course/types.js';
import { compareOutlinePosition } from '../graph/prerequisites.js';
import { isLessonRetryReady } from '../lessons/lesson-retry.js';
import { masteryRank } from '../memory/types.js';
import { localDateKey } from '../progress/xp.js';
import { generateCandidates } from './candidate-selection.js';
import { scoreTerms, staticReason } from './candidate-support.js';
import { noTerms } from './course-context.js';
import type {
  ActivityReason,
  Candidate,
  PlannedActivity,
  ReviewSelectionTrace,
  SchedulerState,
  SessionPlan,
} from './types.js';
import { weekdayCoverage } from './weekday-coverage.js';
import { selectInitialLessons, selectNewTopics } from './weekday-learn.js';
import { recordMultistepReviews, selectMultisteps } from './weekday-multisteps.js';
import { createWeekdayPacking } from './weekday-packing.js';
import { finishWeekdayPlan } from './weekday-plan.js';
import {
  pruneAndRefillReviews,
  selectFallbackReviews,
  selectRankedReviews,
  trimReviewCandidates,
} from './weekday-reviews.js';

function plannedQuiz(state: SchedulerState, budgetMinutes: number): PlannedActivity | undefined {
  if (!state.pendingQuiz || state.pendingQuiz.plannedMinutes > budgetMinutes) return undefined;
  return {
    kind: 'mixed_quiz',
    exerciseIds: [],
    plannedMinutes: state.pendingQuiz.plannedMinutes,
    reason: staticReason('Timed mixed quiz'),
  };
}

function createManualFocusCandidate(
  state: SchedulerState,
  content: ContentIndex,
  conceptId: string,
): Candidate | undefined {
  const concept = content.conceptsById.get(conceptId);
  const lesson = content.lessonsByConcept.get(conceptId);
  const exercise = lesson?.final
    ? content.exercisesById.get(lesson.final)
    : content.exercisesByConcept
        .get(conceptId)
        ?.find((item) => item.role === 'core' || item.role === 'check');
  if (!concept || !exercise) return undefined;
  const priorEvidence = state.mastery.some(
    (record) =>
      record.conceptId === concept.id &&
      (record.inferred || masteryRank(record.state) >= masteryRank('assisted')),
  );
  const kind = lesson ? 'learn' : priorEvidence ? 'practice' : 'learn';
  const reason: ActivityReason = {
    terms: noTerms(),
    summary: 'Manual study override selected from the knowledge map.',
  };
  const plannedMinutes = exercise.est_minutes;
  return {
    activity: {
      kind,
      conceptId: concept.id,
      exerciseIds: [exercise.id],
      plannedMinutes,
      reason,
    },
    score: scoreTerms(reason.terms, plannedMinutes),
    adjustedMinutes: plannedMinutes,
    newConcept: kind === 'learn',
  };
}

// Only reserve a slot for eligible work. Keep other enrollments and subject preferences intact.
function enrollmentCandidate(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  budgetMinutes: number,
  excludedLearnConceptIds: ReadonlySet<string>,
) {
  const courseId = state.nextStudyCourseId;
  if (!courseId || courseId !== state.activeCourseId || !state.studyCourseIds.includes(courseId))
    return;
  const eligible = generateCandidates(
    { ...state, studyCourseIds: [courseId], focusSubjectId: undefined, reviewsPaused: true },
    content,
    now,
  );
  return eligible
    .sort((a, b) =>
      compareOutlinePosition(
        a.activity.conceptId ?? '',
        b.activity.conceptId ?? '',
        content,
        courseId,
      ),
    )
    .find(
      (candidate) =>
        candidate.adjustedMinutes <= budgetMinutes &&
        !excludedLearnConceptIds.has(candidate.activity.conceptId ?? ''),
    );
}

export function packWeekday(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  sessionBudgetMinutes: number,
  excludedLearnConceptIds: ReadonlySet<string> = new Set(),
  excludedReviewConceptIds: ReadonlySet<string> = new Set(),
  reviewSelectionTrace?: ReviewSelectionTrace,
  options: { focusConceptId?: string } = {},
): SessionPlan {
  const enrollment = options.focusConceptId
    ? undefined
    : enrollmentCandidate(state, content, now, sessionBudgetMinutes, excludedLearnConceptIds);
  const focusConceptId = options.focusConceptId ?? enrollment?.activity.conceptId ?? undefined;
  const generatedCandidates = generateCandidates(state, content, now, reviewSelectionTrace);
  const focusAllowedLessonConcepts = new Set(
    (state.lessonRuns ?? [])
      .filter(
        (run) =>
          run.status === 'in_progress' ||
          run.status === 'quiz' ||
          (run.status === 'needs_retry' &&
            isLessonRetryReady(
              run.retryAfter ? new Date(run.retryAfter) : undefined,
              (state.remediationFlags ?? []).some(
                (flag) =>
                  flag.conceptId === run.conceptId &&
                  (flag.status === undefined || flag.status === 'open'),
              ),
              now,
            )),
      )
      .map((run) => run.conceptId),
  );
  const candidates = generatedCandidates.filter(
    (candidate) =>
      (candidate.activity.kind !== 'learn' ||
        (!excludedLearnConceptIds.has(candidate.activity.conceptId ?? '') &&
          (!options.focusConceptId ||
            candidate.activity.conceptId === focusConceptId ||
            focusAllowedLessonConcepts.has(candidate.activity.conceptId ?? '')))) &&
      (candidate.activity.kind !== 'review' ||
        !excludedReviewConceptIds.has(candidate.activity.conceptId ?? '')),
  );
  for (const candidate of generatedCandidates) {
    const conceptId = candidate.activity.conceptId;
    if (
      candidate.activity.kind === 'review' &&
      conceptId &&
      excludedReviewConceptIds.has(conceptId)
    ) {
      reviewSelectionTrace?.results.set(conceptId, 'not_candidate:excludedByReplan');
    }
  }
  const focusCandidate =
    enrollment ??
    (focusConceptId === undefined
      ? undefined
      : (candidates.find(
          (candidate) =>
            candidate.activity.kind === 'learn' && candidate.activity.conceptId === focusConceptId,
        ) ?? createManualFocusCandidate(state, content, focusConceptId)));
  const quiz = enrollment
    ? undefined
    : plannedQuiz(state, sessionBudgetMinutes - (focusCandidate?.adjustedMinutes ?? 0));
  const packing = createWeekdayPacking(content, sessionBudgetMinutes, quiz, reviewSelectionTrace);
  const timezone = state.timezone ?? 'UTC';
  const localToday = localDateKey(now, timezone);
  const coverage = weekdayCoverage(state, content, now);
  const lessons = selectInitialLessons(
    state,
    content,
    now,
    candidates,
    focusCandidate,
    localToday,
    packing,
  );
  const { selectedMultisteps, multistepReviewDimensions } = selectMultisteps(
    candidates,
    content,
    packing,
  );
  const reviewCandidateDetails = trimReviewCandidates(
    candidates,
    state,
    content,
    now,
    localToday,
    multistepReviewDimensions,
  );
  selectNewTopics(
    state,
    content,
    candidates,
    focusConceptId,
    reviewCandidateDetails,
    lessons,
    packing,
    coverage,
  );
  const reviews = selectRankedReviews(
    candidates,
    reviewCandidateDetails,
    lessons.priorityRemediation,
    packing,
    coverage,
  );
  selectFallbackReviews(reviewCandidateDetails, selectedMultisteps, reviews, packing, coverage);

  const { add } = packing;
  const otherCandidates = candidates
    .filter((candidate) => !['review', 'learn'].includes(candidate.activity.kind))
    .filter((candidate) => candidate.activity.kind !== 'multistep')
    .sort((left, right) => right.score - left.score);
  for (const candidate of otherCandidates) add(candidate);

  pruneAndRefillReviews(reviewCandidateDetails, reviews, packing, coverage, reviewSelectionTrace);
  recordMultistepReviews(content, packing);
  return finishWeekdayPlan(
    state,
    content,
    focusConceptId,
    quiz,
    lessons,
    packing,
    reviewSelectionTrace,
  );
}
