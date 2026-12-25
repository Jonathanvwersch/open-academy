import { expect, test } from 'vitest';
import {
  closestToolNames,
  enrichUnknownToolResponse,
  rewriteUnknownToolMessage,
  toolNotFoundHint,
} from './tool-not-found.js';

const guestTools = [
  'get_started',
  'read_course_authoring_guide',
  'list_courses',
  'list_lessons',
  'read_lesson',
  'sign_up',
  'send_feedback',
];

test('an unknown tool name points at the closest real tool', () => {
  expect(closestToolNames('list_course', guestTools)).toEqual(['list_courses']);
  expect(
    closestToolNames('get_study_progres', [
      'get_study_progress',
      'study_topic',
      'get_course_progress',
    ]),
  ).toEqual(['get_study_progress']);
  expect(toolNotFoundHint('list_course', guestTools)).toBe('Closest matches are list_courses.');
});

test('a name with no close match lists the tools a guest can call', () => {
  expect(closestToolNames('save_skill_diagnostic', guestTools)).toEqual([]);
  expect(toolNotFoundHint('save_skill_diagnostic', guestTools)).toBe(
    'Available tools include get_started, read_course_authoring_guide, list_courses, list_lessons, read_lesson, sign_up and send_feedback.',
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

test('rewriting an unknown tool response drops any stale content-length header', async () => {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 3,
    error: { code: -32602, message: 'Tool list_course not found' },
  });
  const response = new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(body)),
    },
  });
  const rewritten = await enrichUnknownToolResponse(response, guestTools);
  expect(rewritten.headers.has('content-length')).toBe(false);
  expect(rewritten.headers.get('content-type')).toBe('application/json');
  expect(await rewritten.text()).toContain('Closest matches are list_courses.');
});
