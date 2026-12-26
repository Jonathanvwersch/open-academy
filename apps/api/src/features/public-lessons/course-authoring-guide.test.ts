import { ConceptSchema } from '@open-academy/engine/internal/course/schemas';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { readCourseAuthoringGuide } from './course-authoring-guide.js';

test('the course authoring guide includes the MCP YAML pack reference', async () => {
  const guide = await readCourseAuthoringGuide();
  expect(guide).toContain('MCP course pack YAML reference');
  expect(guide).toContain('notation.yaml');
  expect(guide).toContain('terms: []');
  expect(guide).toContain('version: 3');
  expect(guide).toContain('`prereqs` is an optional array of objects');
  expect(guide).toContain('Each object requires `id`');
  expect(guide).toContain('must be `hard` or `soft` and defaults to `hard`');
  expect(guide).toContain('knowledge-point title must not contain `$`');
  expect(guide).toContain('knowledge_points');
  expect(guide).toContain('where_this_fits');
  expect(guide).toContain('**Next:**');
  expect(guide).toContain('lesson_only');
  expect(guide).toContain('at least 5 review questions');
  expect(guide).toContain('$-1$');
  expect(guide).toContain('authored lessons must use knowledge_points');
  expect(guide).toContain(
    'A guest or signed-in learner can save, list, open, preview, and edit course drafts',
  );
  expect(guide).toContain('Publishing needs a signed-in account');
  expect(guide).toContain('A first sign-in keeps them');
});

test('the guide shows valid prerequisite objects beside related IDs', async () => {
  const guide = await readCourseAuthoringGuide();
  const snippet = /```yaml\n(prereqs:[\s\S]*?)\n```/.exec(guide)?.[1];
  if (!snippet) throw new Error('Missing prerequisite example');
  const links = ConceptSchema.pick({ prereqs: true, related: true });
  expect(links.parse(parse(snippet))).toEqual({
    prereqs: [
      { id: 'csharp-variables', strength: 'hard' },
      { id: 'csharp-expressions', strength: 'soft' },
    ],
    related: ['csharp-constants'],
  });
});
