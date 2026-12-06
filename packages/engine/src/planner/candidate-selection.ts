import { State } from 'ts-fsrs';
import { isTemplate } from '../course/templates.js';
import type { ContentIndex } from '../course/types.js';
import { createPrerequisiteChecker, masteryKey } from '../graph/prerequisites.js';
import {
  chooseExercise,
  makeCandidate,
  recentlySeenExerciseIds,
  scoreTerms,
} from './candidate-support.js';
import {
  effectiveFocusSubjectId,
  hasCoreExercise,
  hasKnowledgePointLessonContent,
  lessonRetryEligible,
  schedulerCourseContexts,
} from './course-context.js';
import { buildMultistepCandidates } from './multistep-candidates.js';
import {
  buildRemedialReviewActivityForConcept,
  buildReviewCandidateForConcept,
  collectDueReviewCards,
} from './review-candidates.js';
import type { Candidate, ReviewSelectionTrace, SchedulerState } from './types.js';

export function generateCandidates(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  reviewSelectionTrace?: ReviewSelectionTrace,
): Candidate[] {
  const candidates: Candidate[] = [];
  const courseContexts = schedulerCourseContexts(state, content);
  const focusSubjectId = effectiveFocusSubjectId(
    { focusSubjectId: state.focusSubjectId },
    state.studyCourseIds,
    content,
  );
  const newConceptIds = new Set(courseContexts.flatMap((course) => [...course.newConceptIds]));
  const masteryByKey = new Map(
    state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  const prerequisiteChecker = createPrerequisiteChecker(
    masteryByKey,
    state.lessonRuns ?? [],
    content,
  );
  const runByConcept = new Map(state.lessonRuns?.map((run) => [run.conceptId, run]));
  const recentIds = recentlySeenExerciseIds(state, now);
  for (const concept of courseContexts.length ? content.concepts : []) {
    if (concept.status === 'stub') {
      continue;
    }
    const states = concept.dimensions.map((dimension) =>
      masteryByKey.get(masteryKey(concept.id, dimension)),
    );
    const prereqsReady = prerequisiteChecker.chainReady(concept.id);
    const allNotAssessed = states.every((record) => !record || record.state === 'not_assessed');
    const isNew =
      newConceptIds.has(concept.id) &&
      prereqsReady &&
      (allNotAssessed || states.some((record) => record?.state === 'introduced'));
    const isContinuing =
      newConceptIds.has(concept.id) &&
      prereqsReady &&
      states.some((record) => record?.state === 'introduced' || record?.state === 'assisted');
    const hasKnowledgePointLesson = hasKnowledgePointLessonContent(concept.id, content);
    const lessonRun = runByConcept.get(concept.id);
    const lessonRunStatus = lessonRun?.status;
    const retryEligible = lessonRetryEligible(state, lessonRun, now);
    if (lessonRunStatus === 'needs_retry' && !retryEligible) continue;
    const shouldResumeLesson =
      newConceptIds.has(concept.id) &&
      hasKnowledgePointLesson &&
      prereqsReady &&
      (lessonRunStatus === 'in_progress' ||
        (lessonRunStatus === 'needs_retry' && retryEligible) ||
        lessonRunStatus === 'quiz');
    const completedKnowledgePointLesson =
      hasKnowledgePointLesson && lessonRunStatus === 'completed';
    const courseContext =
      courseContexts.find((course) => course.newConceptIds.has(concept.id)) ?? courseContexts[0];
    if (!courseContext) continue;
    const projectId = courseContext.course.units[courseContext.currentUnit - 1]?.project;
    const project = projectId ? content.projectsById.get(projectId) : undefined;
    if (shouldResumeLesson) {
      const finalId = content.lessonsByConcept.get(concept.id)?.final;
      const exercise = finalId ? content.exercisesById.get(finalId) : undefined;
      if (exercise) {
        candidates.push(
          makeCandidate(
            state,
            content,
            concept,
            'learn',
            [exercise],
            courseContext,
            project,
            true,
            100,
          ),
        );
      }
    } else if (!completedKnowledgePointLesson && (isNew || isContinuing)) {
      const dimension = concept.dimensions.find((candidate) => {
        const state = masteryByKey.get(masteryKey(concept.id, candidate))?.state ?? 'not_assessed';
        const hasCoreItem = hasCoreExercise(concept.id, candidate, content);
        return (
          hasCoreItem &&
          (state === 'introduced' || state === 'assisted' || state === 'not_assessed')
        );
      });
      const exercise = hasKnowledgePointLesson
        ? content.exercisesById.get(content.lessonsByConcept.get(concept.id)?.final ?? '')
        : chooseExercise(state, content, concept, dimension, recentIds, {
            roles: ['core', 'check'],
            eligible: (exercise) =>
              (exercise.role === 'core' || exercise.role === 'check') &&
              !exercise.lesson_only &&
              !isTemplate(exercise),
            strict: true,
          });
      if (exercise) {
        candidates.push(
          makeCandidate(
            state,
            content,
            concept,
            isNew ? 'learn' : 'practice',
            [exercise],
            courseContext,
            project,
            isNew,
            isNew ? 0 : 1,
          ),
        );
      }
    }
  }

  if (state.reviewsPaused) return candidates;

  const dueCardsByConcept = collectDueReviewCards(
    state,
    content,
    now,
    focusSubjectId,
    newConceptIds,
    reviewSelectionTrace,
  );

  for (const [conceptId, dueCards] of dueCardsByConcept) {
    const candidate = buildReviewCandidateForConcept(
      state,
      content,
      now,
      conceptId,
      dueCards,
      courseContexts,
      masteryByKey,
      recentIds,
      candidates,
      reviewSelectionTrace,
    );
    if (candidate) candidates.push(candidate);
  }
  const multistepCandidates = buildMultistepCandidates(
    state,
    content,
    now,
    courseContexts,
    masteryByKey,
  );
  candidates.push(...multistepCandidates);
  const cardsByConcept = new Map<string, SchedulerState['cards']>();
  for (const card of state.cards) {
    const conceptCards = cardsByConcept.get(card.conceptId) ?? [];
    conceptCards.push(card);
    cardsByConcept.set(card.conceptId, conceptCards);
  }
  for (const [conceptId, conceptCards] of cardsByConcept) {
    if (
      dueCardsByConcept.has(conceptId) ||
      state.reviewedTodayConceptIds.includes(conceptId) ||
      (focusSubjectId && !newConceptIds.has(conceptId)) ||
      !conceptCards.some((card) => card.fsrs && card.fsrs.state !== State.New)
    ) {
      continue;
    }
    const candidate = buildReviewCandidateForConcept(
      state,
      content,
      now,
      conceptId,
      conceptCards,
      courseContexts,
      masteryByKey,
      recentIds,
      candidates,
    );
    if (candidate) candidates.push(candidate);
  }
  const remediationByPrereq = new Map<string, string[]>();
  for (const flag of state.remediationFlags ?? []) {
    if (
      flag.status === 'resolved' ||
      !flag.targetPrereqId ||
      !content.conceptsById.has(flag.targetPrereqId)
    ) {
      continue;
    }
    const lessonConceptIds = remediationByPrereq.get(flag.targetPrereqId) ?? [];
    lessonConceptIds.push(flag.conceptId);
    remediationByPrereq.set(flag.targetPrereqId, lessonConceptIds);
  }
  for (const [prereqId, lessonConceptIds] of remediationByPrereq) {
    const prereq = content.conceptsById.get(prereqId);
    if (!prereq || prereq.status === 'stub') continue;
    const activity = buildRemedialReviewActivityForConcept(state, content, now, prereqId);
    if (!activity) continue;
    const retryingConcept = content.conceptsById.get(lessonConceptIds[0] ?? '');
    activity.reason.summary = `Review ${prereq.title} before retrying ${retryingConcept?.title ?? lessonConceptIds[0] ?? 'the lesson'}`;
    activity.reason.terms.review += 1000;
    candidates.splice(
      0,
      candidates.length,
      ...candidates.filter(
        (candidate) =>
          candidate.activity.kind !== 'review' || candidate.activity.conceptId !== prereqId,
      ),
    );
    candidates.push({
      activity,
      score: scoreTerms(activity.reason.terms, activity.plannedMinutes),
      adjustedMinutes: activity.plannedMinutes,
      newConcept: false,
      remediation: true,
      courseId: activity.reason.courseId,
    });
  }
  return candidates;
}
