import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { resolveCourse } from './course-extensions.js';

const content = await loadContent();

test('resolveCourse trims and lowercases a public course id', () => {
  expect(resolveCourse(content, 'ML-Foundations')?.id).toBe('ml-foundations');
  expect(resolveCourse(content, ' llm-inference')?.id).toBe('llm-inference');
  expect(resolveCourse(content, '  MATHS-FOR-ML  ')?.id).toBe('maths-for-ml');
  expect(resolveCourse(content, 'not-a-course')).toBeUndefined();
});
