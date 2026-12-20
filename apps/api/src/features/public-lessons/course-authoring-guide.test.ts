import { expect, test } from 'vitest';
import { readCourseAuthoringGuide } from './course-authoring-guide.js';

test('the course authoring guide includes the MCP YAML pack reference', async () => {
  const guide = await readCourseAuthoringGuide();
  expect(guide).toContain('MCP course pack YAML reference');
  expect(guide).toContain('notation.yaml');
  expect(guide).toContain('terms: []');
  expect(guide).toContain('version: 3');
  expect(guide).toContain('knowledge_points');
  expect(guide).toContain('where_this_fits');
  expect(guide).toContain('**Next:**');
  expect(guide).toContain('lesson_only');
  expect(guide).toContain('at least 5 review questions');
  expect(guide).toContain('$-1$');
  expect(guide).toContain('authored lessons must use knowledge_points');
});
