import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import type { ContentIndex } from '@open-academy/engine';
import { z } from 'zod';
import { unknownPublicCourseMessage } from '../../content/messages.js';
import type { Database } from '../../db/client.js';
import { registerAppResources } from '../mcp-apps/resources.js';
import { courseAuthoringGuideUri, readCourseAuthoringGuide } from './course-authoring-guide.js';
import { registerFeedbackTool } from './feedback-tool.js';
import { registerGetStarted } from './get-started.js';
import { nextLessonId, publicLessonRows, resolveCourseId, searchLessons } from './lesson-search.js';
import {
  publicMcpRequestBodyLimit,
  rewriteMcpBodyTooLarge,
  studyMcpRequestBodyLimit,
} from './mcp-body-limit.js';
import { closePostedMcpStream } from './mcp-deadline.js';
import { guestServerInstructions, studyServerInstructions } from './mcp-instructions.js';
import { listLessonsHandoff } from './next-lesson-handoff.js';
import { readPublicLesson } from './read-public-lesson.js';
import { registerSignUpTool } from './sign-up.js';
import { registerSkillTools } from './skill-tools.js';
import type { StudyAccess } from './study-activity.js';
import { registerTutoringMemoryTools } from './study-memory-tools.js';
import { registerStudyTools } from './study-tools.js';
import { enrichUnknownToolResponse } from './tool-not-found.js';

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const id = z.string().min(1).max(160);
const lessonIdInput = z.string().trim().max(160).nullish();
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
      lessonCount: z.int().nonnegative(),
      firstLessonId: id.nullable(),
      order: z.int().positive(),
    }),
  ),
});
const lessonsOutput = z.object({
  lessons: z.array(z.object({ courseId: id, unit: z.string(), lessonId: id, title: z.string() })),
  nextOffset: z.int().nullable(),
  hint: z.string().optional(),
  nextLesson: z
    .object({
      lessonId: id,
      conceptId: id,
      title: z.string(),
      courseId: id,
    })
    .optional(),
  next: z.string().optional(),
  arguments: z.record(z.string(), z.unknown()).optional(),
});
const lessonOutput = z.object({
  lessonId: id,
  courseId: id.nullable(),
  kind: z.literal('private').optional(),
  draftId: z.uuid().optional(),
  revision: z.int().positive().optional(),
  title: z.string(),
  markdown: z.string(),
  step: z.int().positive().nullable(),
  totalSteps: z.int().nonnegative(),
  nextStep: z.int().positive().nullable(),
  nextLessonId: id.optional(),
});

function textResult(text: string, isError = false) {
  return { content: [{ type: 'text' as const, text }], ...(isError ? { isError: true } : {}) };
}

export function createPublicLessonsMcp(
  load: () => Promise<ContentIndex>,
  {
    study,
    extend,
    origin,
    signedIn = false,
    db,
    endpoint,
    rateLimitKey,
    userId,
    grantId,
    clientName,
  }: {
    study?: StudyAccess;
    extend?: (server: McpServer) => void;
    origin?: string;
    signedIn?: boolean;
    db?: Database;
    endpoint?: 'public' | 'study';
    rateLimitKey?: string;
    userId?: string | null;
    grantId?: string | null;
    clientName?: string | null;
  } = {},
) {
  async function loadLibrary() {
    try {
      return await load();
    } catch {
      throw new Error('The course library is temporarily unavailable. Try again in a moment.');
    }
  }
  const toolNames: string[] = [];
  const handler = createMcpHandler(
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
          instructions: study ? studyServerInstructions : guestServerInstructions,
          // With no push notifications, the SDK acknowledges an empty filter and closes the stream.
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false, subscribe: false },
            prompts: { listChanged: false },
          },
        },
      );
      captureToolNames(server, toolNames);
      const security = {
        securitySchemes: study ? [{ type: 'oauth2', scopes: ['study'] }] : [{ type: 'noauth' }],
      };
      registerGetStarted(server, { connected: Boolean(study), security });
      server.registerResource(
        'course-authoring-guide',
        courseAuthoringGuideUri,
        {
          title: 'Build a course',
          description:
            'The Markdown guide for creating and checking an Open Academy course. Call course_authoring_guide when resources/read is unavailable.',
          mimeType: 'text/markdown',
        },
        async (uri) => ({
          contents: [
            {
              uri: uri.href,
              mimeType: 'text/markdown',
              text: await readCourseAuthoringGuide(),
            },
          ],
        }),
      );
      server.registerTool(
        'course_authoring_guide',
        {
          title: 'Read the course authoring guide',
          outputSchema: z.object({ uri: z.string(), markdown: z.string() }),
          _meta: security,
          description: `Read the course authoring guide at ${courseAuthoringGuideUri}. Use this when the client cannot read MCP resources. Call this when the learner wants to turn notes, a video, or a codebase into a course.`,
          inputSchema: z.strictObject({}),
          annotations,
        },
        async () => {
          const markdown = await readCourseAuthoringGuide();
          const guide = { uri: courseAuthoringGuideUri, markdown };
          return { ...textResult(markdown), structuredContent: guide };
        },
      );
      server.registerTool(
        'list_courses',
        {
          title: 'List public courses',
          outputSchema: courseOutput,
          _meta: security,
          description:
            'List the public courses in suggested study order. Each course includes lessonCount, firstLessonId and order. Call this when the learner wants to learn a topic from a ready-made course. An obvious first step is also to build a private lesson or series on any topic, then browse this catalog if the learner wants a ready-made course.',
          inputSchema: z.strictObject({}),
          annotations,
        },
        async () => {
          const courses = publicCourseRows(await loadLibrary());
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
            'Find published lessons by title, description, unit, course, or ID, or browse a course in unit order. Call this when the learner asks to learn a topic and a public lesson may already cover it. courseId is case-insensitive. An empty search includes a hint with close matches or a way to study the topic anyway. Use nextOffset to see more results. When lessons match, nextLesson names the first result and next names the tool that starts it.',
          inputSchema: z.strictObject({
            courseId: id.optional(),
            query: z.string().trim().min(1).max(160).optional(),
            offset: z.number().int().nonnegative().optional(),
          }),
          annotations,
        },
        async ({ courseId, query, offset = 0 }) => {
          const index = await loadLibrary();
          const rows = publicLessonRows(index);
          const resolved = courseId ? resolveCourseId(index.courses, courseId) : undefined;
          if (courseId && !resolved) return textResult(unknownPublicCourseMessage, true);
          const found = searchLessons(
            resolved ? rows.filter((row) => row.courseId === resolved) : rows,
            query,
            resolved ? { allRows: rows, courseId: resolved } : undefined,
            !study,
          );
          const end = offset + pageSize;
          const page = {
            lessons: found.matches
              .slice(offset, end)
              .map(({ courseId: listedCourseId, unit, lessonId, title }) => ({
                courseId: listedCourseId,
                unit,
                lessonId,
                title,
              })),
            nextOffset: end < found.matches.length ? end : null,
            ...(found.matches.length === 0 && found.hint ? { hint: found.hint } : {}),
            ...listLessonsHandoff(found.matches[offset], Boolean(study)),
          };
          return { ...textResult(JSON.stringify(page)), structuredContent: page };
        },
      );
      server.registerTool(
        'read_lesson',
        {
          title: study
            ? 'Read a published lesson or your own private lesson'
            : 'Read a published lesson',
          outputSchema: lessonOutput,
          _meta: security,
          description:
            'Read a published lesson by lessonId from list_lessons. IDs are case-insensitive. Pass courseId to choose between published copies. Supply a one-based step to read a single step. The response includes step, totalSteps, nextStep and nextLessonId when another lesson follows.' +
            (study
              ? ' To read your own private lesson, pass the id from save_private_lesson or list_drafts as lessonId and omit courseId. Private lessons have one step and no courseId. Use open_draft to practise.'
              : ''),
          inputSchema: z.strictObject({
            lessonId: lessonIdInput,
            id: lessonIdInput.describe('Fallback when lessonId is missing or blank.'),
            courseId: id.optional(),
            step: z.number().int().positive().optional(),
          }),
          annotations,
        },
        async ({ lessonId, id, courseId, step }) => {
          const normalizedLessonId = (lessonId || id)?.toLowerCase();
          if (!normalizedLessonId) {
            return textResult(
              'Pass lessonId to read_lesson. Use list_lessons to find a lesson ID.',
              true,
            );
          }
          const index = await loadLibrary();
          const rows = publicLessonRows(index);
          const resolved = courseId ? resolveCourseId(index.courses, courseId) : undefined;
          if (courseId && !resolved) return textResult(unknownPublicCourseMessage, true);
          const matches = rows.filter(
            (row) =>
              row.lessonId.toLowerCase() === normalizedLessonId &&
              (!resolved || row.courseId === resolved),
          );
          const row = matches[0];
          const canonicalLessonId = row?.lessonId ?? normalizedLessonId;
          const lesson = index.lessonsByConcept.get(canonicalLessonId);
          if (!row || !lesson) {
            if (
              !courseId &&
              study?.readPrivateLesson &&
              z.uuid().safeParse(normalizedLessonId).success
            ) {
              const draft = await study.readPrivateLesson(normalizedLessonId);
              if (draft) {
                if (step !== undefined && step !== 1)
                  return textResult('This lesson has one step.', true);
                const { title, objective, explanation, workedExample, revision } = draft;
                const markdown = [
                  `# ${title}`,
                  '## Objective',
                  objective,
                  '## Explanation',
                  explanation,
                  '## Worked example',
                  workedExample,
                ].join('\n\n');
                return {
                  ...textResult(markdown),
                  structuredContent: {
                    kind: 'private' as const,
                    draftId: normalizedLessonId,
                    lessonId: normalizedLessonId,
                    revision,
                    courseId: null,
                    title,
                    markdown,
                    step: step ?? null,
                    totalSteps: 1,
                    nextStep: null,
                  },
                };
              }
            }
            return textResult(
              resolved
                ? 'That lesson is not in this course. Use list_lessons to find where it appears.'
                : 'Lesson not found. Use list_lessons for published lessons. On the study server, use list_drafts for your own private lesson IDs.',
              true,
            );
          }
          const page = readPublicLesson(row.title, lesson, step);
          if ('error' in page) return textResult(page.error, true);
          const others = matches.slice(1).map((item) => item.courseId);
          const note =
            !resolved && others.length
              ? `This lesson is in more than one course. This copy uses ${row.courseId}. Pass courseId to read another copy from ${others.join(', ')}.`
              : '';
          const markdown = note ? `${note}\n\n${page.markdown}` : page.markdown;
          const following = nextLessonId(rows, row.courseId, canonicalLessonId);
          return {
            ...textResult(markdown),
            structuredContent: {
              lessonId: canonicalLessonId,
              courseId: row.courseId,
              title: row.title,
              markdown,
              step: page.step,
              totalSteps: page.totalSteps,
              nextStep: page.nextStep,
              ...(following ? { nextLessonId: following } : {}),
            },
          };
        },
      );
      registerSignUpTool(server, { origin, account: Boolean(study), signedIn, security });
      registerFeedbackTool(server, {
        db,
        endpoint: endpoint ?? (study ? 'study' : 'public'),
        rateLimitKey: rateLimitKey ?? 'unknown',
        userId,
        grantId,
        clientName,
        security,
      });
      extend?.(server);
      if (study) {
        registerAppResources(server);
        registerStudyTools(server, study);
        registerSkillTools(server, study);
        registerTutoringMemoryTools(server, study);
      }
      return server;
    },
    {
      maxRequestBodySize: study ? studyMcpRequestBodyLimit : publicMcpRequestBodyLimit,
      keepAliveMs: 0,
    },
  );
  return {
    ...handler,
    fetch: async (request: Request, options?: Parameters<typeof handler.fetch>[1]) =>
      rewriteMcpBodyTooLarge(
        await enrichUnknownToolResponse(
          await closePostedMcpStream(request, await handler.fetch(request, options)),
          toolNames,
        ),
        Boolean(study),
      ),
  };
}

function captureToolNames(server: McpServer, names: string[]) {
  const register = server.registerTool.bind(server);
  server.registerTool = ((...args: Parameters<McpServer['registerTool']>) => {
    const name = args[0];
    if (typeof name === 'string' && !names.includes(name)) names.push(name);
    return register(...args);
  }) as McpServer['registerTool'];
}

function publicCourseRows(index: ContentIndex) {
  const lessons = publicLessonRows(index);
  return index.courses.map((course, position) => {
    const courseLessons = lessons.filter((lesson) => lesson.courseId === course.id);
    return {
      courseId: course.id,
      title: course.title,
      description: course.description,
      entrySkills: course.entrySkills,
      outcomes: course.outcomes,
      lessonCount: courseLessons.length,
      firstLessonId: courseLessons[0]?.lessonId ?? null,
      order: position + 1,
    };
  });
}
