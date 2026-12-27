import { expect, test } from 'vitest';
import { earliestReview, skillReviewFields } from './mcp-review-handoff.js';

test('skill reviews use the learner’s local day and lose to earlier private reviews', () => {
  const skillReviews = {
    dueNow: 1,
    queue: [{ dueOn: '2026-06-02', diagnosticId: 'map' }],
  };
  const skills = skillReviewFields({ status: 200, body: { skillReviews } }, {});
  const lessons = [
    { id: 'later', title: 'Later', dueAt: '2026-06-03T00:00:00Z' },
    { id: 'first', title: 'First', dueAt: '2026-06-01T22:30:00Z' },
  ];
  const body = { topics: [{ due: false, dueAt: '2026-06-04T00:00:00Z' }] };
  expect(earliestReview(body, lessons, skills, 'Europe/Amsterdam')).toMatchObject({
    next: 'read_skill_map',
    arguments: { diagnosticId: 'map' },
  });
  expect(earliestReview(body, lessons, skills, 'UTC')).toMatchObject({
    next: 'open_draft',
    arguments: { id: 'first' },
  });
});
