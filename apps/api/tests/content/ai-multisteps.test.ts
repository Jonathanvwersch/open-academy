import { expect, test } from 'vitest';
import { loadContent } from '../../src/content/load.js';

test('each AI unit offers a multistep problem using skills from that unit', async () => {
  const pack = await loadContent('content');
  for (const course of pack.courses.filter((course) => course.subject === 'ai')) {
    for (const unit of course.units) {
      const covered = pack.multisteps.some(
        (problem) =>
          problem.course === course.id &&
          problem.parts.every((part) => unit.concepts.includes(part.concept)),
      );
      expect(covered, unit.title).toBe(true);
    }
  }
});
