import type { McpServer } from '@modelcontextprotocol/server';
import type { ContentIndex } from '@open-academy/engine/node';
import { z } from 'zod';
import { unknownPublicCourseMessage } from '../../content/messages.js';
import { reviewDraft } from '../authoring-review.js';
import { publishingGuidance } from '../mcp-publishing.js';
import { idempotentUpdate, idempotentWrite, read, update } from '../mcp-tool-annotations.js';
import { lessonOption, publishOption } from '../mcp-web-option.js';
import { creationStep } from '../review-output.js';
import { authoringOnly, lessonStart } from '../study-start.js';
import {
  courseExtensionInput,
  courseExtensionVersion,
  extendCourse,
  learnerCourseExtensions,
  resolveCourse,
} from './course-extensions.js';
import { draftFilters, draftPage, pageFields } from './draft-list.js';
import { guestAuthoringMessage, guestPublishMessage } from './guest-access.js';
import { type DraftAccess, DraftError, draftLibrary } from './library.js';
import {
  enrollPublishedCourse,
  publishedCourseOutline,
  releaseReference,
} from './release-content.js';
import { fileChanges, privateLesson, seriesId } from './schemas.js';
import { DraftResponse, draftOutputs } from './tool-outputs.js';

export function registerDraftTools(
  server: McpServer,
  access: DraftAccess,
  origin: string,
  loadBase: () => Promise<ContentIndex>,
) {
  const library = draftLibrary({ ...access, origin });
  const versionShape = {
    id: z.uuid().describe('Owned draft ID from list_drafts or the latest save.'),
    revision: z
      .int()
      .positive()
      .describe('Exact current revision from list_drafts or the latest save.'),
  };
  const version = z.object(versionShape);
  const edit = {
    existing: version
      .optional()
      .describe('Supply current ID and revision to replace an owned draft. Omit to create one.'),
  };
  function tool<T extends z.ZodObject>(
    name: keyof typeof draftOutputs,
    title: string,
    description: string,
    schema: T,
    annotations: typeof read,
    run: (args: z.output<T>) => Promise<unknown>,
  ) {
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: schema as z.ZodObject,
        outputSchema: z.object({
          data: draftOutputs[name],
          ...(name === 'list_drafts'
            ? pageFields
            : name === 'save_private_lesson'
              ? creationStep
              : {}),
        }) as z.ZodObject,
        annotations,
        _meta: { securitySchemes: [{ type: 'oauth2', scopes: ['study'] }] },
      },
      async (args) => {
        try {
          const result = await run(args as z.output<T>);
          const { data, option, metadata } =
            result instanceof DraftResponse ? result : new DraftResponse(result);
          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(data) },
              ...(option.webOption ? [{ type: 'text' as const, text: option.webOption }] : []),
              ...(metadata
                ? [
                    {
                      type: 'text' as const,
                      text: 'nextStep' in metadata ? metadata.nextStep : JSON.stringify(metadata),
                    },
                  ]
                : []),
            ],
            structuredContent: { data, ...metadata },
          };
        } catch (error) {
          return {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text:
                  error instanceof DraftError
                    ? error.message
                    : 'Could not complete this draft operation.',
              },
            ],
          };
        }
      },
    );
  }
  tool(
    'get_published_course_outline',
    'Read a shared course outline',
    'Use when inspecting a shared course link without enrolling. Returns release details, course IDs, entry skills and outcomes. Do not use when browsing the public catalog. Use list_courses. If the learner chooses a course, pass its ID and the same release reference to enroll_published_course.',
    releaseReference,
    read,
    (ref) => publishedCourseOutline(access.db, ref),
  );
  tool(
    'enroll_published_course',
    'Enroll in a published course',
    'Use when the learner chooses a shared course. Returns courseId, activeCourseId, path, URL and next step. Do not use when joining a catalog course. Use start_course. Pass the release id and version from the link and courseId from get_published_course_outline. By default this selects the course and closes the previous study session. Saved progress is preserved. Set makeActive to false to enroll without switching. Use the returned courseId for get_course_progress or call get_next_activity to begin.',
    releaseReference.extend({
      authoringOnly,
      makeActive: z
        .boolean()
        .optional()
        .describe('Select this course for the next study session. Defaults to true.'),
      courseId: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .describe('Exact lowercase course ID from get_published_course_outline.'),
    }),
    update,
    async ({ id, version, courseId, makeActive, authoringOnly }) => {
      const { lessonId, ...enrollment } = await enrollPublishedCourse(
        access.db,
        access.userId,
        { id, version },
        courseId,
        access.now(),
        makeActive,
        authoringOnly,
      );
      const start =
        lessonId && !authoringOnly ? lessonStart(lessonId, enrollment.courseId) : undefined;
      return {
        ...enrollment,
        url: new URL(enrollment.path, origin).href,
        ...start,
        nextStep: [
          makeActive === false
            ? 'Enrolled without changing your active course or session.'
            : 'Enrolled and set as your active course.',
          start?.nextStep,
          start && makeActive !== false ? 'Use get_next_activity for planned study.' : '',
        ]
          .join(' ')
          .trim(),
      };
    },
  );
  tool(
    'list_drafts',
    'List saved work',
    'Use when finding saved private lessons and course drafts. Returns up to 40 drafts by default with IDs, revisions, total, hasMore and nextOffset. Pass nextOffset as offset. Omit filters for series counts or pass seriesId for ordered lessons. Do not use when reading source files. Use open_draft.',
    draftFilters,
    read,
    async (filters) => {
      const { data, metadata } = draftPage(await library.list(filters.seriesId), filters);
      return new DraftResponse(data, {}, metadata);
    },
  );
  tool(
    'open_draft',
    'Open saved work',
    'Use when reopening a private lesson for practice or a course draft for editing. Returns the latest lesson question and target or course source files. Do not use when reading text alone or starting public practice. Use read_lesson or study_topic. For a private lesson, teach the worked example, present the current question and wait before using answer_private_lesson. Edit course files with save_course_draft.',
    z.strictObject({ id: versionShape.id }),
    read,
    async ({ id }) => {
      const draft = await library.preview(id);
      if (!('reviewing' in draft)) return draft;
      const { reviewing, ...lesson } = draft;
      return {
        ...lesson,
        tutoring: {
          mode: reviewing ? 'review' : 'practice',
          guidance: reviewing
            ? 'Show each A/B/C/D label once. Ask for unaided recall. If the learner cannot remember and has not tried, give one brief nudge without revealing the answer. If still stuck, use answer_private_lesson with dontRemember set to true and omit option. Show the answer and explanation before continuing.'
            : 'Explain the worked example, then ask one question and wait. If the learner wants a direct explanation, give it. Show options in order using the chat app’s built-in choice controls if available or a plain A/B/C/D list. Never duplicate prefixes. Pass the chosen letter to answer_private_lesson. Only record answers the learner supplied independently. Keep upNext in reserve until the learner answers. You can present it while saving, then confirm its target against the save result before recording another answer.',
        },
      };
    },
  );
  tool(
    'save_private_lesson',
    'Save a private lesson',
    'Build a private lesson or series on any topic. Use when the learner asks to save it. Returns the lesson id and revision. Do not use when saving course YAML. Use save_course_draft. Use Markdown and dollar-delimited LaTeX. Pass existing with id and revision to keep answer count and review date. Reuse series ID and title. Start at 1 and put any final assessment last. Reopen with open_draft. Saving schedules no reviews. Convert with build_from_lesson. Character limits are 160 for title, series ID and series title, 2000 for objective, 24000 for explanation and 6000 for workedExample. Include 1 to 20 questions with 2 to 8 options each. Each prompt, option and feedback allows 2000 characters. Diagnostic IDs allow 200 characters. The skill map allows 8000 characters, a 160 character topic and up to 10 skills with 80 characters per ID, label or topic ID. ' +
      reviewDraft,
    z.strictObject({
      ...edit,
      authoringOnly,
      lesson: privateLesson.describe(
        'Lesson content and questions. Include series metadata only for an ordered series.',
      ),
    }),
    update,
    async ({ existing, lesson, authoringOnly }) => {
      const saved = await library.lesson(lesson, existing?.id, existing?.revision, authoringOnly);
      // The unique position is stable even when parallel saves finish out of order.
      if (existing || authoringOnly || (lesson.series && lesson.series.position !== 1))
        return saved;
      const start = lessonStart(saved.id);
      return new DraftResponse(
        saved,
        await lessonOption(access, origin, saved, lesson.series?.id),
        {
          ...start,
          nextStep: `${start.nextStep} Then use open_draft with id ${saved.id} for practice.`,
        },
      );
    },
  );
  tool(
    'answer_private_lesson',
    'Answer a private lesson question',
    'Use when grading an independent private lesson answer during saved study. Returns correctness, feedback, due date and the next question or completion. Use the id, revision and attempt from open_draft or the latest question target. Show A/B/C/D once without duplicate prefixes. Pass the chosen letter or option ID. Reviews follow learner settings. A wrong option keeps the same question. On repeat passes only, if the learner cannot remember, give one non-spoiling nudge if untried, then use dontRemember without option to reveal and advance. Follow the returned target until passComplete, then follow next for a due review or the next series lesson. Reopen on conflict. Do not use when grading course lessons. Use submit_answer.',
    z.strictObject({
      ...versionShape,
      attempt: z.int().positive().describe('Attempt from the current open_draft target.'),
      option: z
        .union([z.int().nonnegative(), z.string().trim().min(1).max(2000)])
        .optional()
        .describe('Option ID, display letter or zero-based index from the current question.'),
      dontRemember: z
        .boolean()
        .optional()
        .describe('On repeat passes only, record a miss and show the answer. Omit option.'),
    }),
    update,
    async (args) => {
      const { id, revision, attempt, option, dontRemember } = args;
      const body = await library.answer(id, revision, attempt, option, dontRemember);
      return access.reviews
        ? (await access.reviews.finish('answer_private_lesson', args, { status: 200, body })).body
        : body;
    },
  );
  tool(
    'build_from_lesson',
    'Build a course from a lesson or series',
    'Use when converting saved lessons into a new private course with practice, review and assessment. Returns the draft ID and revision. Do not use when editing an existing course. Use save_course_draft. Pass lessonId, a seriesId for all current lessons in order, or the id and revision from save_private_lesson. A single lesson can link its skill diagnostic to the new course. Each call creates a draft. Use its id and revision with export_course or save_course_draft. ' +
      reviewDraft,
    z.object({
      lessonId: z
        .uuid()
        .optional()
        .describe(
          'Private lesson ID from list_drafts. Choose exactly one of lessonId, seriesId or id.',
        ),
      seriesId: seriesId
        .optional()
        .describe(
          'Lowercase series ID from list_drafts. Uses all current revisions. Omit revision.',
        ),
      id: versionShape.id.optional().describe('Alternate saved lesson ID. Requires revision.'),
      revision: versionShape.revision
        .optional()
        .describe(
          'Required with id, optional with lessonId to check freshness. Omit with seriesId.',
        ),
    }),
    update,
    async ({ id, lessonId, seriesId, revision }) => {
      if ([id, lessonId, seriesId].filter(Boolean).length !== 1)
        throw new DraftError('Provide exactly one of lessonId or seriesId.');
      if (seriesId) {
        if (revision !== undefined)
          throw new DraftError('A series uses the current lesson revisions.');
        return library.fromSeries(seriesId);
      }
      if (lessonId) return library.fromLesson(lessonId, revision);
      if (!id || revision === undefined)
        throw new DraftError('Provide the saved revision with id.');
      return library.fromLesson(id, revision);
    },
  );
  tool(
    'get_course_extension_context',
    'Inspect a course for extension',
    'Use when planning additions to an existing course. Do not use when inspecting a private draft. Use preview_course. Use its courseId from the conversation or get_course_progress. IDs ignore case and surrounding spaces. Returns courseVersion, numbered units, topics, prerequisites and source IDs. Read read_course_authoring_guide and get approval for the plan. Saving additions requires sign-in and the returned courseVersion.',
    z.strictObject({ courseId: courseExtensionInput.shape.courseId }),
    read,
    async ({ courseId }) => {
      const index = await learnerCourseExtensions(access.db, access.userId, await loadBase());
      const course = resolveCourse(index, courseId);
      if (!course) throw new DraftError(unknownPublicCourseMessage);
      return {
        courseId: course.id,
        courseVersion: courseExtensionVersion(index, course.id),
        title: course.title,
        description: course.description,
        units: course.units.map(({ title, intro, concepts }, indexInCourse) => ({
          unitNumber: indexInCourse + 1,
          title,
          intro,
          topics: concepts.map((id) => {
            const topic = index.conceptsById.get(id);
            return {
              id,
              title: topic?.title,
              description: topic?.description,
              domain: topic?.domain,
              prerequisites: topic?.prereqs,
            };
          }),
        })),
        sourceIds: index.sourceIndex?.sources.map(({ id }) => id),
        authoringGuide: 'academy://guides/build-a-course',
        authoringGuideTool: 'read_course_authoring_guide',
      };
    },
  );
  tool(
    'extend_course',
    'Extend a course with new lessons',
    [
      'Use when adding approved lessons directly to a signed-in learner’s course. Do not use when editing an unpublished draft. Use save_course_draft.',
      reviewDraft,
      'First inspect get_course_extension_context and call read_course_authoring_guide for extension rules.',
      'Compare the request with existing lesson topics and descriptions. If it is already taught, point to the lesson and offer a follow-up that adds something new. For a one-off explanation and quiz, teach in chat and leave the course alone. Saved additions use spaced review.',
      'If the request seems unrelated to the course, explain the mismatch and ask whether to keep it here or study it separately. If a required prerequisite is missing or thinly covered, ask whether the learner already knows it or wants it included. Reuse any answers they already gave.',
      'Show the proposed topics in order, where they fit, and which prerequisites are already covered, assumed known, or would be added. Let the learner remove or change topics and wait for their approval of the resulting plan before writing or saving.',
      'If the learner drops a prerequisite they still need, offer a short refresher or narrow the new material to what they can study. If a new prerequisite or refresher belongs before a lesson they already completed, offer it as optional practice and preserve the existing lesson’s requirements.',
      'Send the courseVersion returned by get_course_extension_context for the plan. If the course changed, read it again and show any material changes to the topics, prerequisites or placement for approval before retrying.',
      'Write new concept, lesson and exercise YAML with reliable citations, practice and review questions, and a final assessment per topic. Register new sources in sources/index.yaml and cite them in lessons by link and page or section.',
      'Place topic groups before or after an existing or earlier added topic, or at a numbered unit’s start or end. Place prerequisites first. Saves the validated extension atomically. Returns the course and topic IDs. Identical retries reuse the saved extension. Read get_course_extension_context again to show the updated map.',
    ].join(' '),
    courseExtensionInput,
    idempotentUpdate,
    async ({ courseVersion, ...extension }) => {
      if (!access.author) throw new DraftError(guestAuthoringMessage(origin));
      return extendCourse(access.db, access.userId, await loadBase(), extension, courseVersion);
    },
  );
  tool(
    'save_course_draft',
    'Edit a private course',
    'Use when saving a private YAML course for guests or signed-in learners. Returns the draft ID, revision, issues and next step. Do not use when saving one lesson or a series. Use save_private_lesson. To convert saved lessons use build_from_lesson. First call read_course_authoring_guide and agree on the goal, prior knowledge, study time, finish date and review preferences. Reuse diagnostic levels and topic IDs to avoid retesting. Send files by relative path. Pass existing with the current id and revision to edit. Supplied files replace their previous contents and null deletes a file. For large courses send smaller batches using each returned revision. Check issues and nextStep before preview_course. ' +
      reviewDraft +
      ' ' +
      publishingGuidance,
    z.strictObject({
      ...edit,
      authoringOnly,
      title: z
        .string()
        .trim()
        .min(1)
        .max(160)
        .describe('Display title of the private course draft.'),
      files: fileChanges.describe(
        'Map relative paths without content/ to YAML strings or null for deletion.',
      ),
    }),
    update,
    async ({ title, files, existing, authoringOnly }) => {
      const { authoringOnly: skip, ...saved } = await library.course(
        title,
        files,
        existing?.id,
        existing?.revision,
        authoringOnly,
      );
      if (skip || saved.issues.length) return saved;
      const start = lessonStart(saved.id);
      return { ...saved, ...start, nextStep: `${start.nextStep} ${saved.nextStep}` };
    },
  );
  tool(
    'preview_course',
    'Preview course lessons',
    'Use when previewing the latest saved course draft. Returns the current revision and outline or lesson preview. Do not use when exact revision validation is required. Use export_course. Omit topicId for the units and prerequisites or supply it for one lesson and its questions. Check the returned revision even if you supplied one. Use open_draft for private lessons. ' +
      reviewDraft +
      ' ' +
      publishingGuidance,
    z.object({
      id: versionShape.id,
      revision: versionShape.revision
        .optional()
        .describe('Optional reference only. Preview always reads the latest revision.'),
      topicId: z
        .string()
        .min(1)
        .max(160)
        .optional()
        .describe('Exact topic ID from the outline. Omit for all units.'),
    }),
    read,
    ({ id, topicId }) => library.previewCourse(id, topicId),
  );
  tool(
    'export_course',
    'Check and export a course',
    'Use when validating and exporting an exact saved course revision. Returns the title and YAML files keyed by path under content/. Reopen a stale revision with open_draft. Do not use when inspecting lessons. Use preview_course. Signed-in authors can publish directly through MCP after confirmation.',
    version,
    read,
    ({ id, revision }) => library.checked(id, revision),
  );
  tool(
    'publish_course',
    'Publish a course',
    'Use when a signed-in author wants to publish a validated course directly through MCP. Pass the owned draft id and exact current revision. Omit confirmPublish to check the title and revision first. Explain that all files become public and downloadable. Only set confirmPublish to true after explicit author confirmation for that revision. Returns the public URL, id, version, courseId and all courses. Retrying the same current revision returns the same release. Do not use when requesting catalog review. Use submit_course_to_catalog.',
    version.extend({
      authoringOnly,
      confirmPublish: z
        .boolean()
        .optional()
        .describe(
          'Set true only after the author explicitly approves making this exact revision and all files public. False or omitted returns a private preview and confirmation prompt.',
        ),
    }),
    { ...idempotentWrite, openWorldHint: true },
    async ({ id, revision, confirmPublish, authoringOnly }) => {
      if (!access.author) throw new DraftError(guestPublishMessage(origin));
      if (confirmPublish !== true) {
        const { title } = await library.checked(id, revision);
        return {
          published: false,
          id,
          revision,
          title,
          approvalUrl: new URL(`/api/drafts/${id}/preview/${revision}`, origin).href,
          nextStep: `Ask the author to confirm making this revision and all downloadable files public. Only after explicit confirmation call publish_course with the same id and revision and confirmPublish set to true.${authoringOnly === undefined ? '' : ` Keep authoringOnly set to ${authoringOnly}.`}`,
        };
      }
      const { authoringOnly: skip, ...release } = await library.publish(
        id,
        revision,
        authoringOnly,
      );
      return new DraftResponse(
        {
          ...release,
          published: true,
          ...(skip
            ? { nextStep: 'Published. Share the URL with the author.' }
            : {
                next: 'enroll_published_course',
                arguments: {
                  id: release.id,
                  version: release.version,
                  courseId: release.courses[0].id,
                },
                nextStep:
                  lessonStart(id).nextStep +
                  ' Only enroll by request with enroll_published_course using the returned arguments.',
              }),
          courseId: release.courses[0].id,
          url: new URL(release.path, origin).href,
        },
        skip ? {} : await publishOption(access, origin, release.id, revision),
      );
    },
  );
  tool(
    'submit_course_to_catalog',
    'Request catalog inclusion',
    'Use when a signed-in author approves catalog review of an already published course. Do not use when publishing a draft. Use publish_course. Pass the owned release id and version from publish_course or list_drafts. Checks the published files and requests review directly through MCP. Returns requested and version. Repeating keeps the same request. This does not publish a draft or guarantee a listing.',
    z.strictObject({
      id: versionShape.id.describe('Owned draft ID from publish_course or list_drafts.'),
      version: versionShape.revision
        .max(2147483647)
        .describe(
          'Published version from publish_course or list_drafts, independent of the draft revision.',
        ),
    }),
    { ...idempotentUpdate, openWorldHint: true },
    ({ id, version }) => library.submit(id, version),
  );
  tool(
    'delete_draft',
    'Delete a saved draft',
    'Use when permanently deleting one owned private lesson or course draft. Do not use when inspecting deletion candidates. Use list_drafts. Check list_drafts for the title and published version. Deleting a published draft also removes its public releases. Explain the impact and get explicit confirmation for that item first. Returns whether it was deleted or already absent.',
    z.object({ id: versionShape.id }),
    { ...idempotentUpdate, openWorldHint: true },
    ({ id }) => library.deleteDraft(id),
  );
}
