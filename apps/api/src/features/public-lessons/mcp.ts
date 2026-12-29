import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import type { ContentIndex } from '@open-academy/engine';
import { z } from 'zod';
import { env } from '../../config.js';
import { type CatalogDeck, defaultDeckMetadata, defaultDecks } from '../../content/decks.js';
import { unknownPublicCourseMessage } from '../../content/messages.js';
import type { Database } from '../../db/client.js';
import { reviewChecklist, reviewDraft } from '../authoring-review.js';
import { registerAppResources } from '../mcp-apps/resources.js';
import { read as annotations, write } from '../mcp-tool-annotations.js';
import { courseAuthoringGuideUri, readCourseAuthoringGuide } from './course-authoring-guide.js';
import { registerPublicDecks } from './deck-tools.js';
import { registerFeedbackTool } from './feedback-tool.js';
import { registerGetStarted } from './get-started.js';
import type { GuestReviews } from './guest-deck-tools.js';
import {
  nextLessonId,
  publicCourseRows,
  publicLessonRows,
  resolveCourseId,
  searchLessons,
} from './lesson-search.js';
import {
  publicMcpRequestBodyLimit,
  rewriteMcpBodyTooLarge,
  studyMcpRequestBodyLimit,
} from './mcp-body-limit.js';
import { closePostedMcpStream } from './mcp-deadline.js';
import { guestServerInstructions, studyServerInstructions } from './mcp-instructions.js';
import { listLessonsHandoff } from './next-lesson-handoff.js';
import { lessonOutput, readPublicLesson } from './read-public-lesson.js';
import { registerSignUpTool } from './sign-up.js';
import { registerSkillTools } from './skill-tools.js';
import { firstAction } from './starter-guidance.js';
import type { StudyAccess } from './study-activity.js';
import { filterStudyDiscovery, legacyNames } from './study-discovery.js';
import { registerTutoringMemoryTools } from './study-memory-tools.js';
import { registerStudyTools } from './study-tools.js';
import { enrichUnknownToolResponse } from './tool-not-found.js';
import {
  courseOutput,
  lessonsOutput,
  pageSize,
  searchTopics,
  type TopicSearch,
  topicInput,
  topicOutput,
} from './topic-search.js';

const id = z.string().min(1).max(160);
const lessonIdInput = z.string().trim().max(160).nullish();

function textResult(text: string, isError = false) {
  return { content: [{ type: 'text' as const, text }], ...(isError ? { isError: true } : {}) };
}

export function createPublicLessonsMcp(
  load: () => Promise<ContentIndex>,
  {
    study,
    guestReviews,
    extend,
    origin,
    signedIn = false,
    decks,
    db,
    endpoint,
    rateLimitKey,
    userId,
    grantId,
    clientName,
  }: {
    study?: StudyAccess;
    guestReviews?: GuestReviews;
    decks?: () => CatalogDeck[];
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
  function discover(index: ContentIndex, query: string, offset = 0, courseId?: string) {
    try {
      return searchTopics(
        index,
        (decks ?? defaultDeckMetadata)(),
        query,
        offset,
        Boolean(study),
        signedIn,
        courseId,
      );
    } catch {
      throw new Error('The public catalog is temporarily unavailable. Try again later.');
    }
  }
  const search: TopicSearch = async (query, offset) => {
    const { matched: _, ...page } = discover(await loadLibrary(), query, offset);
    return page;
  };
  const toolNames: string[] = [];
  const handler = createMcpHandler(
    () => {
      const filtered = Boolean(study) && env.ACADEMY_MCP_FILTERED_DISCOVERY;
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
            resources: { listChanged: false, subscribe: false },
            prompts: { listChanged: false },
          },
        },
      );
      const discovery = filterStudyDiscovery(server, signedIn, filtered);
      configureToolDiscovery(server, toolNames, Boolean(study), discovery.visible);
      const security = {
        securitySchemes: study ? [{ type: 'oauth2', scopes: ['study'] }] : [{ type: 'noauth' }],
      };
      registerGetStarted(server, {
        connected: Boolean(study),
        learner: study?.learner,
        search,
        canPreview: async (deckId, cardId) => {
          const reviews = study?.reviewItems ?? (await guestReviews?.(false))?.reviews;
          return reviews ? reviews.decks.canPreview(deckId, cardId) : true;
        },
        load: loadLibrary,
        decks: decks ?? defaultDecks,
        userId,
        security,
        suggestion: study?.interests?.suggestion,
      });
      server.registerResource(
        'course-authoring-guide',
        courseAuthoringGuideUri,
        {
          title: 'Build a course',
          description:
            'The Markdown guide for creating and checking an Open Academy course. Call read_course_authoring_guide when resources/read is unavailable.',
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
        'read_course_authoring_guide',
        {
          title: 'Read the course authoring guide',
          outputSchema: z.object({ uri: z.string(), markdown: z.string() }),
          _meta: security,
          description: `Returns the Markdown authoring guide and resource URI. Use when the client cannot read MCP resources or the learner wants to turn notes, a video, or a codebase into a course. Reading the guide creates no draft. Do not use when choosing existing material. Use list_courses. ${reviewDraft} ${reviewChecklist}`,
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
          outputSchema: topicOutput
            .partial()
            .extend({ courses: z.union([topicOutput.shape.courses, courseOutput.shape.courses]) }),
          _meta: security,
          description:
            'Browse the public catalog in suggested study order. Use when browsing courses. To learn a topic from a ready-made course use get_started with the topic first. Returns ordered course IDs, entry skills, outcomes, lesson counts and firstLessonId. With a query, returns matching public courses, lessons and flashcard decks. Do not use when fetching lesson text. Use read_lesson.',
          inputSchema: topicInput,
          annotations,
        },
        async ({ query, offset }) => {
          if (query) {
            const page = await search(query, offset);
            return { ...textResult(JSON.stringify(page)), structuredContent: page };
          }
          const courses = publicCourseRows(await loadLibrary());
          return {
            content: [
              ...textResult(JSON.stringify(courses)).content,
              ...textResult(firstAction()).content,
            ],
            structuredContent: { courses, learning: firstAction() },
          };
        },
      );
      server.registerTool(
        'list_lessons',
        {
          title: study ? 'Find published lessons or your private series' : 'Find public lessons',
          outputSchema: lessonsOutput,
          _meta: security,
          description:
            'Find public courses, lessons and flashcard decks by topic or language. Use when browsing lessons. To learn a topic use get_started first. Search by title, description, unit or ID, or pass a case-insensitive courseId to browse in unit order. Pass nextOffset as offset for more results. Check the hint when available. Returns lesson IDs, titles, units and nextOffset. Do not use when fetching text. Use read_lesson.' +
            (study?.interests ? ' Unmatched searches are saved as study interests.' : '') +
            (study
              ? ' For published practice use the returned study_topic arguments. If no course matches, courseId can be your private series ID. Use open_draft with a private lessonId as id.'
              : ''),
          inputSchema: z.strictObject({
            courseId: id
              .optional()
              .describe(
                study
                  ? 'Course ID from list_courses or private series ID from list_drafts. Omit for all published lessons.'
                  : 'Case-insensitive ID from list_courses. Omit to search all public courses.',
              ),
            ...topicInput.shape,
          }),
          annotations: study?.interests ? write : annotations,
        },
        async ({ courseId, query, offset = 0 }) => {
          const index = await loadLibrary();
          const resolved = courseId ? resolveCourseId(index.courses, courseId) : undefined;
          const privateSeries = courseId && !resolved;
          if (query && !privateSeries) {
            const { matched, ...page } = discover(index, query, offset, resolved);
            if (!matched && !resolved) await study?.interests?.remember(query);
            return { ...textResult(JSON.stringify(page)), structuredContent: page };
          }
          const rows = publicLessonRows(index);
          let candidates = resolved ? rows.filter((row) => row.courseId === resolved) : rows;
          if (privateSeries) {
            const seriesId = courseId.trim().toLowerCase();
            const drafts = seriesId && study?.listDrafts ? await study.listDrafts(seriesId) : [];
            candidates = drafts.flatMap(({ id, title, objective, series, kind }) =>
              kind === 'lesson' && series?.id === seriesId
                ? [
                    {
                      courseId: seriesId,
                      courseTitle: series.title,
                      unit: series.title,
                      lessonId: id,
                      title,
                      description: objective ?? '',
                    },
                  ]
                : [],
            );
            if (!candidates.length) return textResult(unknownPublicCourseMessage, true);
          }
          const found = searchLessons(
            candidates,
            query,
            courseId ? { allRows: rows, courseId: resolved ?? courseId } : undefined,
            !study,
          );
          const end = offset + pageSize;
          const first = found.matches[offset];
          const page = {
            ...(!privateSeries && { learning: firstAction(query ?? courseId) }),
            lessons: found.matches
              .slice(offset, end)
              .map(({ courseId: listedCourseId, unit, lessonId, title }) => ({
                courseId: listedCourseId,
                unit,
                lessonId,
                title,
              })),
            nextOffset: end < found.matches.length ? end : null,
            ...(found.hint ? { hint: found.hint } : {}),
            ...(privateSeries
              ? first && { next: 'open_draft', arguments: { id: first.lessonId } }
              : listLessonsHandoff(first, Boolean(study))),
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
            'Use when the learner wants text by ID without starting a session or saving progress. Returns Markdown, title, step counts and navigation IDs. Do not use when searching by topic. Use list_lessons. Pass a lessonId from list_lessons and optionally courseId to select a copy. IDs ignore case. Omit step for the whole lesson or pass a one-based step and follow nextStep. Check nextLessonId for the following lesson.' +
            (study
              ? ' For a private lesson, use its id from list_drafts as lessonId and omit courseId. Use open_draft to practise, study_topic to start a published topic or get_current_lesson for the active session.'
              : ''),
          inputSchema: z.strictObject({
            lessonId: lessonIdInput.describe(
              study
                ? 'Case-insensitive lessonId from list_lessons or private lesson UUID from list_drafts. Required unless id is supplied.'
                : 'Case-insensitive lessonId from list_lessons. Required unless id is supplied.',
            ),
            id: lessonIdInput.describe('Fallback when lessonId is missing or blank.'),
            courseId: id
              .optional()
              .describe(
                'Case-insensitive courseId from list_lessons to select a copy. Omit for the first match.',
              ),
            step: z
              .number()
              .int()
              .positive()
              .optional()
              .describe('One-based step or nextStep. Omit for the complete lesson.'),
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
          const resolved = courseId ? resolveCourseId(index.courses, courseId) : undefined;
          if (courseId && !resolved) return textResult(unknownPublicCourseMessage, true);
          const rows = publicLessonRows(index);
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
      if (!study) registerPublicDecks(server, decks ?? defaultDecks, search, guestReviews);
      extend?.(server);
      if (study) {
        registerAppResources(server);
        registerStudyTools(server, study, search);
        registerSkillTools(server, study);
        registerTutoringMemoryTools(server, study);
      }
      discovery.install();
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

const alwaysLoad = new Set([
  'get_started',
  'read_tutoring_memory',
  'read_skill_map',
  'save_skill_diagnostic',
  'update_skill_evidence',
  'get_study_progress',
  'get_current_lesson',
  'get_next_activity',
  'submit_answer',
]);

function configureToolDiscovery(
  server: McpServer,
  names: string[],
  study: boolean,
  visible?: (name: string) => boolean,
) {
  const register = server.registerTool.bind(server);
  server.registerTool = ((...args: Parameters<McpServer['registerTool']>) => {
    const name = args[0];
    if (!names.includes(name) && (!visible || visible(name))) names.push(name);
    const alias = study || name !== 'get_next_activity' ? legacyNames.get(name) : undefined;
    if (alias) register(alias, args[1], args[2]);
    if (alwaysLoad.has(name) && (study || name === 'get_started')) {
      const config = args[1];
      args[1] = { ...config, _meta: { ...config._meta, 'anthropic/alwaysLoad': true } };
    }
    return register(...args);
  }) as McpServer['registerTool'];
}
