import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from 'vitest';
import { createApp } from '../../app.js';
import { loadContent } from '../../content/load.js';
import { unknownPublicCourseMessage } from '../../content/messages.js';
import type { Database } from '../../db/client.js';

const endpoint = new URL('http://localhost/api/mcp');
const db = {} as Database;

test('read_lesson selects a course and reports step navigation', async () => {
  const app = createApp({
    db,
    content: await loadContent('tests/fixtures/content'),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const client = new Client({ name: 'academy-lesson-reading-test', version: '1.0' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(endpoint, {
        fetch: async (input, init) => app.request(input, init),
      }),
    );
    const listed = structured<{ lessons: { lessonId: string }[]; hint?: string }>(
      await client.callTool({
        name: 'list_lessons',
        arguments: { courseId: 'FIXTURE-COURSE', query: 'vectors' },
      }),
    );
    expect(listed.lessons.map((lesson) => lesson.lessonId)).toContain('vectors');
    const unknownCourse = await client.callTool({
      name: 'list_lessons',
      arguments: { courseId: 'missing-course' },
    });
    expect(unknownCourse.isError).toBe(true);
    expect(JSON.stringify(unknownCourse.content)).toContain(unknownPublicCourseMessage);

    const first = structured<LessonPage>(
      await client.callTool({ name: 'read_lesson', arguments: { lessonId: 'vectors', step: 1 } }),
    );
    expect(first).toMatchObject({
      courseId: 'fixture-course',
      step: 1,
      totalSteps: 2,
      nextStep: 2,
      nextLessonId: 'derivatives',
    });
    expect(first.markdown).toContain('Compute vector magnitudes');
    expect(first.markdown).toContain('A robot, image, or model');
    expect(first.markdown).toContain('Vector magnitude');
    expect(first.markdown).not.toContain('Vector operations');
    expect(first.markdown).not.toContain('**Next:**');

    const last = structured<LessonPage>(
      await client.callTool({ name: 'read_lesson', arguments: { lessonId: 'vectors', step: 2 } }),
    );
    expect(last.nextStep).toBeNull();
    expect(last.markdown).toContain('Vector operations');
    expect(last.markdown).toContain('**Next:**');
    expect(last.markdown).not.toContain('A robot, image, or model');

    const whole = structured<LessonPage>(
      await client.callTool({ name: 'read_lesson', arguments: { lessonId: 'vectors' } }),
    );
    expect(whole.step).toBeNull();
    expect(whole.nextStep).toBeNull();
    expect(whole.markdown).toContain('Vector magnitude');
    expect(whole.markdown).toContain('Vector operations');

    const switched = structured<LessonPage>(
      await client.callTool({
        name: 'read_lesson',
        arguments: { lessonId: 'linear-models', courseId: 'Fixture-Switching-Course' },
      }),
    );
    expect(switched.courseId).toBe('fixture-switching-course');
    expect(switched.nextLessonId).toBe('switching-topic');
    const shared = structured<LessonPage>(
      await client.callTool({ name: 'read_lesson', arguments: { lessonId: 'linear-models' } }),
    );
    expect(shared.markdown).toContain('Pass courseId to read another');
    expect(shared.courseId).not.toBe(switched.courseId);
    const absent = await client.callTool({
      name: 'read_lesson',
      arguments: { lessonId: 'vectors', courseId: 'fixture-third-course' },
    });
    expect(absent.isError).toBe(true);
    expect(JSON.stringify(absent.content)).toContain('not in this course');
    const empty = structured<{ lessons: unknown[]; hint: string }>(
      await client.callTool({ name: 'list_lessons', arguments: { query: 'underwater basket' } }),
    );
    expect(empty.lessons).toEqual([]);
    expect(empty.hint).toMatch(/10-minute Socratic session/);
  } finally {
    await client.close();
  }
});

type LessonPage = {
  courseId: string;
  markdown: string;
  step: number | null;
  totalSteps: number;
  nextStep: number | null;
  nextLessonId?: string;
};

function structured<T>(result: { structuredContent?: unknown; content?: unknown }) {
  return (result.structuredContent ??
    JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}')) as T;
}
