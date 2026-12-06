import { readFile } from 'node:fs/promises';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { type ContentIndex, type IndexedLesson, sanitizePageContent } from '@open-academy/engine';
import { z } from 'zod';
import { repositoryPath } from '../../paths.js';
import type { StudyAccess } from './study-activity.js';
import { registerStudyTools } from './study-tools.js';
import { lessonWalkthroughGuidance } from './tutoring.js';

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const id = z.string().min(1).max(160);
const pageSize = 40;
const courseOutput = z.object({
  courses: z.array(
    z.object({
      courseId: id,
      title: z.string(),
      description: z.string().optional(),
      entrySkills: z
        .array(z.object({ skill: z.string(), topicId: id.optional(), courseId: id.optional() }))
        .optional(),
      outcomes: z.array(z.string()).optional(),
    }),
  ),
});
const lessonsOutput = z.object({
  lessons: z.array(z.object({ courseId: id, unit: z.string(), lessonId: id, title: z.string() })),
  nextOffset: z.int().nullable(),
});
const lessonOutput = z.object({ lessonId: id, title: z.string(), markdown: z.string() });

function publicLessons(index: ContentIndex) {
  return index.courses.flatMap((course) =>
    course.units.flatMap((unit) =>
      unit.concepts.flatMap((lessonId) => {
        const topic = index.conceptsById.get(lessonId);
        return topic?.status === 'authored' && index.lessonsByConcept.has(lessonId)
          ? [{ courseId: course.id, unit: unit.title, lessonId, title: topic.title }]
          : [];
      }),
    ),
  );
}

function textResult(text: string, isError = false) {
  return { content: [{ type: 'text' as const, text }], ...(isError ? { isError: true } : {}) };
}

function readLesson(title: string, lesson: IndexedLesson, step?: number) {
  // Project only the text a learner reads. Exercise-backed blocks also exist in older packs.
  const sections =
    lesson.knowledge_points?.map((point) => ({
      title: point.title,
      body: [point.tldr, point.explain, point.worked].filter(Boolean).join('\n\n'),
    })) ??
    lesson.blocks.flatMap((block) =>
      'exercise' in block ? [] : [{ title: block.kind, body: block.md }],
    );
  if (step !== undefined && !sections[step - 1]) {
    return textResult(`This lesson has ${sections.length} steps.`, true);
  }
  const text = [`# ${title}`];
  if (!step && lesson.knowledge_points) {
    const objective = lesson.blocks.find((block) => block.kind === 'objective')?.md;
    for (const part of [
      objective,
      lesson.where_this_fits,
      ...(lesson.recap?.map((item) => item.text) ?? []),
    ]) {
      if (part) text.push(sanitizePageContent(part));
    }
  }
  sections.forEach((section, i) => {
    if (!step || step === i + 1)
      text.push(`## ${i + 1}. ${section.title}\n\n${sanitizePageContent(section.body)}`);
  });
  if (!step && lesson.knowledge_points && lesson.summary)
    text.push(sanitizePageContent(lesson.summary));
  return textResult(text.join('\n\n'));
}

const learnerOnboarding = [
  'If someone asks to get started with Open Academy and has not chosen a goal, ask whether they want to build a course or study an existing one.',
  'When they want to build, read academy://guides/build-a-course. Ask only for missing details: their goal, starting knowledge, total study time, when they want to finish, and whether they want spaced reviews. Wait for their answer before drafting an outline. For one-off study without reviews, teach in chat with worked examples, practice and a final quiz without enrolling or scheduling reviews. Ask before publishing.',
  'When the learner asks to extend a course, use their current course when clear and inspect course_extension_context. Flag material that seems out of scope and ask about needed prerequisites the course does not cover well. Show the proposed additions and where they fit. Let the learner revise the plan and wait for approval before using extend_course. Show the updated course map after saving.',
  'When they want to study and have not named a course, use course_progress to check what they are studying. Offer to resume or help them pick a course. When the learner asks to start or resume, follow the study tools.',
].join(' ');

export function createPublicLessonsMcp(
  load: () => Promise<ContentIndex>,
  {
    study,
    extend,
    origin,
  }: {
    study?: StudyAccess;
    extend?: (server: McpServer) => void;
    origin?: string;
  } = {},
) {
  async function loadLibrary() {
    try {
      return await load();
    } catch {
      throw new Error('The course library is temporarily unavailable. Try again in a moment.');
    }
  }
  return createMcpHandler(
    () => {
      const server = new McpServer(
        {
          name: 'open-academy',
          title: 'Open Academy',
          version: '1.0.0',
          icons: origin?.startsWith('https://')
            ? [
                {
                  src: new URL('/mcp-icon.png', origin).href,
                  mimeType: 'image/png',
                  sizes: ['120x120'],
                },
              ]
            : undefined,
        },
        {
          instructions: study
            ? learnerOnboarding +
              ' ' +
              lessonWalkthroughGuidance +
              ' Answer one-off questions directly. When the learner wants practice, follow the tutoring guidance returned with each activity. Ask one focused question, wait for their reasoning, then respond to what they actually said. Explain directly when asked. Never submit your own answer for the learner. Use next_activity to continue this learner’s course. Present one question at a time and wait for their answer. A timed quiz requires explicit readiness. Academy uses its own clock. If no published lesson fits, offer to create a private lesson. Use course_progress for course-by-course progress and update_study_settings for preferences.'
            : 'Answer direct questions directly. For tutoring, find a public lesson, explain with a worked example and ask one question at a time. Public reading does not save progress. Mention the study connection when the learner asks to save or resume.',
        },
      );
      if (study) {
        server.registerPrompt(
          'get_started',
          {
            title: 'Get started with Open Academy',
            description: 'Choose whether to build a course or study one.',
          },
          () => ({
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: 'Help me get started with Open Academy. ' + learnerOnboarding,
                },
              },
            ],
          }),
        );
      }
      const security = {
        securitySchemes: study ? [{ type: 'oauth2', scopes: ['study'] }] : [{ type: 'noauth' }],
      };
      server.registerResource(
        'course-authoring-guide',
        'academy://guides/build-a-course',
        {
          title: 'Build a course',
          description: 'The Markdown guide for creating and checking an Open Academy course.',
          mimeType: 'text/markdown',
        },
        async (uri) => ({
          contents: [
            {
              uri: uri.href,
              mimeType: 'text/markdown',
              text: await Promise.all(
                ['first-course.md', 'CONTENT_FORMAT.md'].map((file) =>
                  readFile(repositoryPath('docs', file), 'utf8'),
                ),
              )
                .then((parts) => parts.join('\n\n'))
                .catch(() => {
                  throw new Error('The course-authoring guide is temporarily unavailable.');
                }),
            },
          ],
        }),
      );
      server.registerTool(
        'list_courses',
        {
          title: 'List public courses',
          outputSchema: courseOutput,
          _meta: security,
          description: 'List the courses in the public Open Academy curriculum and their IDs.',
          inputSchema: z.strictObject({}),
          annotations,
        },
        async () => {
          const index = await loadLibrary();
          const courses = index.courses.map(
            ({ id: courseId, title, description, entrySkills, outcomes }) => ({
              courseId,
              title,
              description,
              entrySkills,
              outcomes,
            }),
          );
          return { ...textResult(JSON.stringify(courses)), structuredContent: { courses } };
        },
      );
      server.registerTool(
        'list_lessons',
        {
          title: 'Find public lessons',
          outputSchema: lessonsOutput,
          _meta: security,
          description:
            'Find published lessons by title or ID, or browse a course in unit order. Use nextOffset to see more results.',
          inputSchema: z.strictObject({
            courseId: id.optional(),
            query: z.string().trim().min(1).max(160).optional(),
            offset: z.number().int().nonnegative().optional(),
          }),
          annotations,
        },
        async ({ courseId, query, offset = 0 }) => {
          const index = await loadLibrary();
          if (courseId && !index.courses.some((course) => course.id === courseId))
            return textResult('Unknown public course. Use list_courses to find a course ID.', true);
          const search = query?.toLowerCase();
          const matches = publicLessons(index).filter(
            (row) =>
              (!courseId || row.courseId === courseId) &&
              (!search || `${row.title} ${row.lessonId}`.toLowerCase().includes(search)),
          );
          const end = offset + pageSize;
          const page = {
            lessons: matches.slice(offset, end),
            nextOffset: end < matches.length ? end : null,
          };
          return { ...textResult(JSON.stringify(page)), structuredContent: page };
        },
      );
      server.registerTool(
        'read_lesson',
        {
          title: 'Read a public lesson',
          outputSchema: lessonOutput,
          _meta: security,
          description:
            'Read a published lesson, including its worked examples. Supply a one-based step number to read a single step.',
          inputSchema: z.strictObject({
            lessonId: id,
            step: z.number().int().positive().optional(),
          }),
          annotations,
        },
        async ({ lessonId, step }) => {
          const index = await loadLibrary();
          const row = publicLessons(index).find((item) => item.lessonId === lessonId);
          const lesson = index.lessonsByConcept.get(lessonId);
          if (!row || !lesson)
            return textResult('Unknown public lesson. Use list_lessons to find a lesson ID.', true);
          const result = readLesson(row.title, lesson, step);
          return result.isError
            ? result
            : {
                ...result,
                structuredContent: { lessonId, title: row.title, markdown: result.content[0].text },
              };
        },
      );
      extend?.(server);
      if (study) registerStudyTools(server, study);
      return server;
    },
    { maxRequestBodySize: 64 * 1024 },
  );
}
