import { globSync } from 'node:fs';
import { resolve } from 'node:path';
import { balancedShard } from './balanced-shard.js';

// Rounded test durations per file from GitHub Actions run 47729831403.
const secondsByFile = new Map<string, number>([
  ['almost-follow-up.spec.ts', 8],
  ['app-sidebar.spec.ts', 31],
  ['cache-freshness.spec.ts', 9],
  ['connector-consent.spec.ts', 7],
  ['demo-entry.spec.ts', 5],
  ['design-rubric.spec.ts', 18],
  ['done-today.spec.ts', 3],
  ['enter-continues.spec.ts', 8],
  ['error-recovery.spec.ts', 5],
  ['final-question-repeat.spec.ts', 2],
  ['frontend-recovery.spec.ts', 13],
  ['generated-pack-smoke.spec.ts', 1],
  ['instant-next-question.spec.ts', 11],
  ['landing.spec.ts', 42],
  ['layout.spec.ts', 39],
  ['learn-course.spec.ts', 38],
  ['learn-refresh.spec.ts', 8],
  ['learner-memory.spec.ts', 6],
  ['learning-library.spec.ts', 9],
  ['learning-loop.spec.ts', 37],
  ['lesson-motion.spec.ts', 12],
  ['lesson-prerequisites.spec.ts', 1],
  ['lesson-quiz.spec.ts', 21],
  ['lesson-runner.spec.ts', 88],
  ['lesson-step-navigation.spec.ts', 17],
  ['login.spec.ts', 35],
  ['math-punctuation.spec.ts', 3],
  ['multistep.spec.ts', 3],
  ['paper-ai-prompt.spec.ts', 2],
  ['paper-reader.spec.ts', 26],
  ['placement-withdrawal.spec.ts', 1],
  ['placement.spec.ts', 10],
  ['probability-basics.spec.ts', 1],
  ['published-course.spec.ts', 3],
  ['remediation.spec.ts', 1],
  ['responsive-spacing.spec.ts', 6],
  ['resume-review.spec.ts', 1],
  ['reviews.spec.ts', 20],
  ['session-cleanup.spec.ts', 13],
  ['session-prefetch.spec.ts', 11],
  ['stable-problem-card.spec.ts', 13],
  ['status-pages.spec.ts', 2],
  ['streak.spec.ts', 3],
  ['study-map.spec.ts', 2],
  ['timed-mixed-quiz.spec.ts', 1],
  ['timed-quiz-home.spec.ts', 1],
  ['tutor-history.spec.ts', 1],
  ['tutor-sidebar.spec.ts', 92],
]);

export function browserShard(testDir: string, shard: string): RegExp[] {
  const [index, count] = shard.split('/').map(Number);
  const tests = globSync('**/*.{spec,test}.{js,jsx,ts,tsx,mjs,mjsx,mts,mtsx,cjs,cjsx,cts,ctsx}', {
    cwd: testDir,
    exclude: ['**/node_modules/**'],
  }).map((path) => ({ test: path, path, seconds: secondsByFile.get(path) ?? 5 }));

  // Assign complete spec files so beforeAll and serial groups stay together.
  return balancedShard(tests, index, count).map((path) => {
    const absolute = resolve(testDir, path).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${absolute}$`);
  });
}
