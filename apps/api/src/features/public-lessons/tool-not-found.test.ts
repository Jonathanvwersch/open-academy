import { expect, test } from 'vitest';
import { closestToolNames, rewriteUnknownToolMessage, toolNotFoundHint } from './tool-not-found.js';

const guestTools = [
  'get_started',
  'list_courses',
  'list_lessons',
  'read_lesson',
  'sign_up',
  'send_feedback',
];

test('an unknown tool name points at the closest real tool', () => {
  expect(closestToolNames('list_course', guestTools)).toEqual(['list_courses']);
  expect(
    closestToolNames('study_progres', ['study_progress', 'study_topic', 'course_progress']),
  ).toEqual(['study_progress']);
  expect(toolNotFoundHint('list_course', guestTools)).toBe('Closest matches are list_courses.');
});

test('a name with no close match lists the tools a guest can call', () => {
  expect(closestToolNames('save_skill_diagnostic', guestTools)).toEqual([]);
  expect(toolNotFoundHint('save_skill_diagnostic', guestTools)).toBe(
    'Available tools include get_started, list_courses, list_lessons, read_lesson, sign_up and send_feedback.',
  );
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 3,
    error: { code: -32602, message: 'Tool save_skill_diagnostic not found' },
  });
  expect(rewriteUnknownToolMessage(body, guestTools)).toContain(
    'Available tools include get_started',
  );
  expect(rewriteUnknownToolMessage(body, guestTools)).not.toMatch(/—/);
});
