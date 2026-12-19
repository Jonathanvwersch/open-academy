import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { unknownCourseMessage } from '../../content/messages.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';

const fixture = loadContent('tests/fixtures/content');

test('course readiness normalizes a course id and points unknown courses to list_courses', async () => {
  const lookups: Array<string | undefined> = [];
  const learner = {
    course: async ({ courseId }: { courseId?: string }) => {
      lookups.push(courseId);
      return courseId === 'llm-inference'
        ? { status: 200 as const, body: { course: { id: courseId, title: 'LLM Inference' } } }
        : { status: 404 as const, body: { error: 'Course not found' } };
    },
  } as unknown as EngineLearner;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: {
      learner: () => learner,
      activeQuiz: async () => undefined,
      readPaperPage: async () => {
        throw new Error('unused');
      },
    } satisfies StudyAccess,
  });
  const client = new Client({ name: 'course-readiness-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  try {
    const tools = (await client.listTools()).tools;
    const evidence = tools.find((tool) => tool.name === 'update_skill_evidence')?.description ?? '';
    const diagnostic =
      tools.find((tool) => tool.name === 'save_skill_diagnostic')?.description ?? '';
    expect(evidence).toContain('skillIds are lowercase kebab-case, such as activation-functions.');
    expect(evidence.includes('topicId')).toBe(false);
    expect(evidence.includes('courseId')).toBe(false);
    expect(diagnostic).toContain(
      'skillIds, topicId, and courseId are lowercase kebab-case, such as activation-functions.',
    );
    expect(`${evidence} ${unknownCourseMessage}`).not.toMatch(/[:—–]/);

    for (const courseId of ['LLM-Inference', ' llm-inference', 'llm-inference ']) {
      const ready = await data(client, 'course_readiness', { courseId });
      expect(ready.course).toMatchObject({ id: 'llm-inference' });
    }
    expect(
      await errorBody(client, 'course_readiness', { courseId: 'nonexistent-course-xyz' }),
    ).toEqual({ error: unknownCourseMessage });
    expect(
      await errorBody(client, 'course_progress', { courseId: 'nonexistent-course-xyz' }),
    ).toEqual({ error: unknownCourseMessage });
    expect(lookups).toEqual([
      'llm-inference',
      'llm-inference',
      'llm-inference',
      'nonexistent-course-xyz',
      'nonexistent-course-xyz',
    ]);
  } finally {
    await client.close();
  }
});

async function data(client: Client, name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structured = result.structuredContent as { data?: { course?: { id: string } } } | undefined;
  return (
    structured?.data ??
    (JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as {
      course?: { id: string };
    })
  );
}

async function errorBody(client: Client, name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).toBe(true);
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as { error?: string };
}
