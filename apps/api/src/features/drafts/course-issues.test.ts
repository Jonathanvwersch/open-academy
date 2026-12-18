import { expect, test } from 'vitest';
import { courseDraftIssues } from './course-issues.js';

test('course draft checks report what is still missing or invalid', () => {
  expect(courseDraftIssues({})).toEqual([
    'Include a course, authored lesson and practice questions.',
  ]);
  const issues = courseDraftIssues({ 'courses/broken.yaml': 'id: [' });
  expect(issues.length).toBeGreaterThan(0);
  expect(issues.some((issue) => issue.includes('courses/broken.yaml'))).toBe(true);
});
