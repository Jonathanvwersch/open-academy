import { topicIsComplete } from '../graph/course-status.js';
import { masteryKey } from '../graph/prerequisites.js';
import type { MasteryRecords, RunRecords } from './course-payload.js';
import type { ContentIndex } from './types.js';

export function completedTopicIds(index: ContentIndex, mastery: MasteryRecords, runs: RunRecords) {
  const masteryStates = new Map(
    mastery.map((row) => [masteryKey(row.conceptId, row.dimension), row.state]),
  );
  const runStatuses = new Map(runs.map((run) => [run.conceptId, run.status]));
  return new Set(
    index.concepts
      .filter((concept) =>
        topicIsComplete(
          runStatuses.get(concept.id),
          concept.dimensions.map(
            (dimension) => masteryStates.get(masteryKey(concept.id, dimension)) ?? 'not_assessed',
          ),
        ),
      )
      .map((concept) => concept.id),
  );
}

export function countCourseTopics(
  index: ContentIndex,
  courseConceptIds: readonly string[],
  complete: ReadonlySet<string>,
) {
  const topics = courseConceptIds.filter((id) => index.conceptsById.get(id)?.status !== 'stub');
  const topicsTotal = topics.length;
  const topicsDone = topics.filter((id) => complete.has(id)).length;
  return { topicsTotal, topicsDone };
}
