import { isReviewPoolExercise } from '@open-academy/engine/internal/course/review-pool';
import { expect, test } from 'vitest';
import { loadContentFixture } from '../content-test-utils.js';

test('each AI topic dimension has two fixed review questions outside the lesson and quiz', async () => {
  const pack = await loadContentFixture('content');
  const topics = new Set(
    pack.courses
      .filter((course) => course.subject === 'ai')
      .flatMap((course) => course.units.flatMap((unit) => unit.concepts)),
  );
  for (const id of topics) {
    const lesson = pack.lessonsByConcept.get(id);
    const concept = pack.conceptsById.get(id);
    if (!lesson || !concept) throw new Error(`Missing authored AI topic ${id}`);
    const used = new Set([
      lesson.final,
      ...(lesson.knowledge_points ?? []).flatMap((point) => point.problems),
    ]);
    const fresh = (pack.exercisesByConcept.get(id) ?? []).filter(
      (q) => !used.has(q.id) && isReviewPoolExercise(q),
    );
    for (const dimension of concept.dimensions) {
      expect(
        fresh.filter((q) => q.dimension === dimension).length,
        `${id} / ${dimension}`,
      ).toBeGreaterThanOrEqual(2);
    }
  }
});
