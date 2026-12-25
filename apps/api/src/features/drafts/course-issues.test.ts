import { expect, test } from 'vitest';
import { courseDraftIssues, courseDraftNextStep, formatValidationIssues } from './course-issues.js';

const skeleton = {
  'notation.yaml': 'terms: []\n',
  'curriculum.yaml': `schedule: { mon: 45, tue: 45, wed: 45, thu: 45, fri: 45, sat: 120, sun: 60 }
domains:
  - { id: maps, title: Maps, description: "Read a map." }
courses: [map-reading]
default_course: map-reading
`,
  'concepts/maps.yaml': `domain: maps
concepts:
  - id: map-scale
    title: Map scale
    description: "Read a scale."
    difficulty: 1
    est_minutes: 20
    goal_weight: 1
    dimensions: [conceptual]
    prereqs: []
    related: []
    objectives:
      - { text: "Read a map scale.", dimension: conceptual }
    projects: []
    sources: []
    status: stub
`,
  'courses/map-reading.yaml': `id: map-reading
title: Map reading
description: "Read a map."
units:
  - title: Basics
    concepts: [map-scale]
`,
};

test('course draft checks report what is still missing or invalid', () => {
  expect(courseDraftIssues({})).toEqual([
    'Add a course file at courses/<id>.yaml.',
    'Add authored lessons at lessons/<concept-id>.yaml and set status authored on those concepts.',
    'Add practice questions at exercises/<concept-id>.yaml.',
  ]);
  const issues = courseDraftIssues({ 'courses/broken.yaml': 'id: [' });
  expect(issues.length).toBeGreaterThan(0);
  expect(formatValidationIssues(issues)).not.toMatch(/[:—–]/);
  expect(issues.some((issue) => issue.includes('courses/broken.yaml'))).toBe(true);
});

test('a course skeleton names the missing lessons and practice questions', () => {
  const issues = courseDraftIssues(skeleton);
  expect(issues).toEqual([
    'Add authored lessons at lessons/<concept-id>.yaml and set status authored on those concepts.',
    'Add practice questions at exercises/<concept-id>.yaml.',
  ]);
  expect(issues.join(' ')).not.toContain('Include a course');
  expect(issues.join(' ')).not.toMatch(/[:—–]/);
  expect(courseDraftNextStep(issues, false)).toContain('save_course_draft');
  expect(courseDraftNextStep(issues, false)).toContain('existing');
  expect(courseDraftNextStep(issues, false)).toContain('returned id and revision');
  expect(courseDraftNextStep([], true)).toContain('preview_course');
  expect(courseDraftNextStep([], true)).toContain('export_course');
  expect(courseDraftNextStep([], true)).toContain('publish_course');
  expect(`${courseDraftNextStep(issues, false)} ${courseDraftNextStep([], true)}`).not.toMatch(
    /[:—–]/,
  );
});

test('validation messages fit whole issues and count every omission', () => {
  const first = 'a'.repeat(6967);
  const second = 'b'.repeat(32);
  expect(formatValidationIssues([first, second])).toBe(`${first}\n${second}`);
  const result = formatValidationIssues([first, second, 'last']);
  expect(result).toBe(`${first}\n... and 2 more validation issues`);
  expect(result.length).toBeLessThanOrEqual(7000);
  expect(formatValidationIssues(['x'.repeat(7001)])).toBe('... and 1 more validation issue');
  expect(formatValidationIssues(['one', 'two', 'three'], 2)).toBe(
    'one\ntwo\n... and 1 more validation issue',
  );
});
