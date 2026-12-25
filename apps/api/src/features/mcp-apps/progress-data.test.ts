import { expect, test } from 'vitest';
import { copy, summary } from './widgets/progress-data.js';

const title = 'Logic: A — B <img src=x>';
const course = {
  id: 'internal-id',
  title,
  topicsDone: 3,
  topicsTotal: 7,
  masteryCounts: { independent: 2, retained: 1 },
};
const progress = {
  subjects: [{ courses: [course] }],
  topicsDone: 3,
  topicsTotal: 7,
  streak: { current: 4 },
};
const plan = {
  studyCourses: [course],
  dueReviews: 0,
  nextLesson: { title },
  next: 'get_next_activity',
};

test('progress keeps course titles verbatim and summarizes mastery and streaks', () => {
  const result = summary(progress);
  expect(result).toEqual({
    heading: copy.progress,
    metrics: [
      [copy.topics, '3 / 7'],
      [copy.streak, 4],
    ],
    courses: [{ title, done: 3, total: 7, mastery: ['2 independent', '1 retained'] }],
    action: { label: copy.resume, message: copy.continueMessage },
  });
  expect(summary({ ...progress, streakDays: 0 }).metrics?.[1]).toEqual([copy.streak, 0]);
  expect(summary({ ...progress, topicsDone: 7 }).action?.label).toBe(copy.explore);
});

test('plan prioritizes an active session, then reviews, then the returned lesson', () => {
  expect(summary(plan)).toMatchObject({
    heading: copy.plan,
    lesson: title,
    courses: [{ title }],
    metrics: [[copy.due, 0]],
    action: { label: copy.lesson, message: copy.continueMessage },
  });
  const due = { ...plan, dueReviews: 2 };
  expect(summary(due).action?.message).toBe(copy.reviewMessage);
  expect(summary({ ...due, activeSessionId: 'internal-id' }).action?.label).toBe(copy.resume);
  expect(JSON.stringify(summary(plan))).not.toContain('internal-id');
});

test('reviews use the combined due count and omit the button when caught up', () => {
  expect(summary({ dueNow: 3, privateLessons: [{}] })).toMatchObject({
    metrics: [[copy.due, 3]],
    action: { label: copy.start, message: copy.reviewMessage },
  });
  expect(summary({ dueNow: 0 })).toMatchObject({ heading: copy.clear, action: undefined });
});

test('empty learners can explore courses or resume saved work without exposing ids', () => {
  const empty = { subjects: [], topicsDone: 0, topicsTotal: 0 };
  for (const data of [empty, { studyCourses: [], dueReviews: 0 }])
    expect(summary(data).action).toEqual({ label: copy.explore, message: copy.browse });
  const saved = summary({ ...empty, next: 'open_draft', nextStep: 'Open internal-id' });
  expect(saved.action?.label).toBe(copy.resume);
  expect(JSON.stringify(saved)).not.toContain('internal-id');
});

test('courses without started work resume a saved next step or offer exploration', () => {
  const data = { subjects: [{ courses: [{ ...course, status: 'not_started' }] }] };
  for (const input of [
    data,
    { ...data, next: 'start_course' },
    { ...data, next: 'choose_active_course' },
  ])
    expect(summary(input)).toMatchObject({
      heading: copy.courses,
      courses: [],
      action: { label: copy.explore, message: copy.browse },
    });
  for (const next of ['open_draft', 'read_skill_map'])
    expect(summary({ ...data, next }).action).toEqual({
      label: copy.resume,
      message: copy.continueMessage,
    });
});

test('additional views get a summary without showing raw server instructions', () => {
  expect(summary({ subjects: [{ courses: [{ ...course, status: 'active' }] }] }).heading).toBe(
    copy.courses,
  );
  expect(summary({ nodes: [] }).heading).toBe(copy.map);
  expect(summary({ skills: [] }).heading).toBe(copy.skills);
  expect(summary({ units: [] }).heading).toBe(copy.week);
  expect(
    summary({ dailyMinutes: { m: 10, t: 10, w: 10, th: 10, f: 10, s: 10, su: 0 } }).metrics,
  ).toEqual([[copy.minutes, 60]]);
});

test('malformed results use the unavailable path and all authored copy is safe', () => {
  for (const data of [
    null,
    {},
    { dueNow: -1 },
    { ...progress, subjects: [null] },
    { ...plan, studyCourses: [{}] },
  ])
    expect(() => summary(data)).toThrow();
  for (const text of Object.values(copy)) expect(text).not.toMatch(/[:—]/);
});
