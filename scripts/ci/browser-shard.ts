import { globSync } from 'node:fs';
import { resolve } from 'node:path';
import { balancedShard } from './balanced-shard.js';

// Rounded test durations per file from GitHub Actions run 47727291885.
const secondsByFile = new Map<string, number>([
  ['almost-follow-up.spec.ts', 5],
  ['app-sidebar.spec.ts', 29],
  ['cache-freshness.spec.ts', 6],
  ['connector-consent.spec.ts', 5],
  ['demo-entry.spec.ts', 4],
  ['design-rubric.spec.ts', 10],
  ['done-today.spec.ts', 2],
  ['enter-continues.spec.ts', 10],
  ['error-recovery.spec.ts', 8],
  ['frontend-recovery.spec.ts', 13],
  ['instant-next-question.spec.ts', 16],
  ['landing.spec.ts', 34],
  ['layout.spec.ts', 37],
  ['learn-course.spec.ts', 32],
  ['learn-refresh.spec.ts', 7],
  ['learner-memory.spec.ts', 6],
  ['learning-library.spec.ts', 7],
  ['learning-loop.spec.ts', 37],
  ['lesson-motion.spec.ts', 14],
  ['lesson-quiz.spec.ts', 33],
  ['lesson-runner.spec.ts', 88],
  ['lesson-step-navigation.spec.ts', 16],
  ['login.spec.ts', 30],
  ['math-punctuation.spec.ts', 3],
  ['multistep.spec.ts', 2],
  ['paper-ai-prompt.spec.ts', 1],
  ['paper-reader.spec.ts', 18],
  ['placement-withdrawal.spec.ts', 1],
  ['placement.spec.ts', 8],
  ['published-course.spec.ts', 2],
  ['remediation.spec.ts', 1],
  ['responsive-spacing.spec.ts', 3],
  ['resume-review.spec.ts', 1],
  ['reviews.spec.ts', 16],
  ['session-cleanup.spec.ts', 16],
  ['session-prefetch.spec.ts', 14],
  ['stable-problem-card.spec.ts', 14],
  ['status-pages.spec.ts', 2],
  ['streak.spec.ts', 4],
  ['study-map.spec.ts', 3],
  ['tutor-history.spec.ts', 1],
  ['tutor-sidebar.spec.ts', 78],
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
