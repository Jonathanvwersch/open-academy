import { expect, test } from 'vitest';
import { studyMemoryTopicLabel } from '../api/tutoring-memory.js';
import { tutoringMemoryRequest, tutoringMemoryUpdate } from './tutoring-memory-schema.js';

test('automatic memory lookup and handoffs preserve long course and concept IDs', () => {
  const prefix = 'x'.repeat(158);
  const title = `${prefix}🧠 and its applications`;
  const scope = {
    conceptId: `published-982c9e18-d59a-4a13-a132-94b610ef54e0-1--${'topic-'.repeat(26)}one`,
    courseId: `course-${'subject-'.repeat(25)}one`,
  };
  const topic = studyMemoryTopicLabel(title);
  expect(topic).toBe(`${prefix}…`);
  expect(studyMemoryTopicLabel('A short title')).toBe('A short title');
  const query = { ...scope, topic };
  expect(tutoringMemoryRequest.parse(query)).toEqual(query);
  const handoff = {
    action: 'save_memory',
    memory: { ...query, kind: 'handoff', summary: 'Read the example.', nextStep: 'Try it.' },
  };
  expect(tutoringMemoryUpdate.parse(handoff)).toEqual(handoff);
});
