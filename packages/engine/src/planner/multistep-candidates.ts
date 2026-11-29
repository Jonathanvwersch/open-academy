import { State } from 'ts-fsrs';
import type { ContentIndex } from '../course/types.js';
import { topicIsComplete } from '../graph/course-status.js';
import { masteryKey } from '../graph/prerequisites.js';
import { isDueToday } from '../memory/fsrs.js';
import type { MasteryRecord } from '../memory/types.js';
import { scoreTerms } from './candidate-support.js';
import { SCHEDULER_CONFIG } from './config.js';
import type { SchedulerCourseContext } from './course-context.js';
import { noTerms } from './course-context.js';
import type { ActivityReason, Candidate, SchedulerState } from './types.js';

export function buildMultistepCandidates(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  courseContexts: SchedulerCourseContext[],
  masteryByKey: Map<string, MasteryRecord>,
): Candidate[] {
  if (state.multistepsAllowed === false || SCHEDULER_CONFIG.multistep.maxPerSession < 1) return [];
  const candidates: Candidate[] = [];
  const eligibleCourseIds = new Set(courseContexts.map(({ course }) => course.id));
  const dueCards = state.cards.filter(
    (card) =>
      card.fsrs &&
      card.fsrs.state !== State.New &&
      isDueToday(card.dueAt, now, state.timezone ?? 'UTC'),
  );
  const recentCutoff = now.getTime() - SCHEDULER_CONFIG.multistep.repeatDays * 86_400_000;
  const recentlyCompleted = new Set(
    (state.multistepCompletions ?? [])
      .filter(({ completedAt }) => new Date(completedAt).getTime() >= recentCutoff)
      .map(({ multistepId }) => multistepId),
  );
  for (const multistep of content.multisteps) {
    const topicIds = [...new Set(multistep.parts.map(({ concept }) => concept))];
    const testedDimensions = new Set(
      multistep.parts.map(({ concept, exercise }) => `${concept}/${exercise.dimension}`),
    );
    const dueTopicIds = new Set(
      dueCards
        .filter((card) => testedDimensions.has(`${card.conceptId}/${card.dimension}`))
        .map((card) => card.conceptId),
    );
    if (
      !eligibleCourseIds.has(multistep.course) ||
      recentlyCompleted.has(multistep.id) ||
      dueTopicIds.size < SCHEDULER_CONFIG.multistep.minimumDueTopics ||
      !topicIds.every((conceptId) => {
        const concept = content.conceptsById.get(conceptId);
        if (!concept || concept.status === 'stub') return false;
        const lessonRunStatus = state.lessonRuns?.find(
          (run) => run.conceptId === conceptId,
        )?.status;
        const dimensionStates = concept.dimensions.map(
          (dimension) =>
            masteryByKey.get(masteryKey(conceptId, dimension))?.state ?? 'not_assessed',
        );
        return topicIsComplete(lessonRunStatus, dimensionStates);
      })
    ) {
      continue;
    }
    const exerciseIds = multistep.parts.map(({ exercise }) => exercise.id);
    const plannedMinutes = Math.ceil(
      multistep.parts.reduce((total, { exercise }) => total + exercise.est_minutes, 0) +
        SCHEDULER_CONFIG.multistep.extraMinutes,
    );
    const terms = noTerms();
    terms.review = dueTopicIds.size;
    const reason: ActivityReason = {
      courseId: multistep.course,
      multistepId: multistep.id,
      topicIds,
      terms,
      summary: `Multistep problem: ${multistep.title}`,
    };
    candidates.push({
      activity: {
        kind: 'multistep',
        exerciseIds,
        plannedMinutes,
        reason,
      },
      score: scoreTerms(terms, plannedMinutes),
      adjustedMinutes: plannedMinutes,
      newConcept: false,
      courseId: multistep.course,
    });
  }
  return candidates;
}
