import type { McpServer } from '@modelcontextprotocol/server';
import type { ContentIndex } from '@open-academy/engine/node';
import { z } from 'zod';
import { unknownPublicCourseMessage } from '../../content/messages.js';
import { lessonOption, publishOption } from '../mcp-web-option.js';
import {
  courseExtensionInput,
  courseExtensionVersion,
  extendCourse,
  learnerCourseExtensions,
  resolveCourse,
} from './course-extensions.js';
import {
  type DraftAccess,
  DraftError,
  draftLibrary,
  guestAuthoringMessage,
  guestPublishMessage,
} from './library.js';
import {
  enrollPublishedCourse,
  publishedCourseOutline,
  releaseReference,
} from './release-content.js';
import { fileChanges, privateLesson, seriesId } from './schemas.js';

// Keep the JSON reference reusable as input to strict follow-up tools.
class DraftResponse {
  constructor(
    readonly data: unknown,
    readonly option: { webOption?: string } = {},
  ) {}
}

export function registerDraftTools(
  server: McpServer,
  access: DraftAccess,
  origin: string,
  loadBase: () => Promise<ContentIndex>,
) {
  const library = draftLibrary({ ...access, origin });
  const versionShape = { id: z.uuid(), revision: z.int().positive() };
  const version = z.object(versionShape);
  const edit = { existing: version.optional() };
  function tool<T extends z.ZodObject>(
    name: string,
    title: string,
    description: string,
    schema: T,
    read: boolean | 'delete',
    run: (args: z.output<T>) => Promise<unknown>,
    publicWrite = false,
  ) {
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: schema as z.ZodObject,
        outputSchema: z.object({ data: z.unknown() }),
        annotations: {
          readOnlyHint: read === true,
          destructiveHint: read !== true,
          idempotentHint: read !== false,
          openWorldHint: publicWrite,
        },
        _meta: { securitySchemes: [{ type: 'oauth2', scopes: ['study'] }] },
      },
      async (args) => {
        try {
          const result = await run(args as z.output<T>);
          const { data, option } =
            result instanceof DraftResponse ? result : new DraftResponse(result);
          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(data) },
              ...(option.webOption ? [{ type: 'text' as const, text: option.webOption }] : []),
            ],
            structuredContent: { data },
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
    'published_course_outline',
    'Read a shared course outline',
    'Look up a published release by the ID and version in its link. Review its entry skills and outcomes before the learner decides whether to enroll.',
    releaseReference,
    true,
    (ref) => publishedCourseOutline(access.db, ref),
  );
  tool(
    'enroll_published_course',
    'Enroll in a published course',
    'When the learner asks to start a shared course, use the release ID and version from its link and the course ID from published_course_outline. Enrolling also sets the course as active. Call next_activity immediately when the learner is ready to start studying, or course_progress or study_topic with the returned courseId. Repeating the call preserves progress.',
    releaseReference.extend({ courseId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) }),
    false,
    async ({ id, version, courseId }) => {
      const enrollment = await enrollPublishedCourse(
        access.db,
        access.userId,
        { id, version },
        courseId,
        access.now(),
      );
      return {
        ...enrollment,
        url: new URL(enrollment.path, origin).href,
        nextStep:
          'Enrolled and set as your active course. Call next_activity now to start the first lesson, or course_progress with this courseId to view the syllabus.',
      };
    },
  );
  tool(
    'list_drafts',
    'List saved work',
    'List your saved lessons, their review dates, and course drafts. An obvious first step for a new learner is to build a private lesson or series on any topic with save_private_lesson.',
    z.strictObject({}),
    true,
    () => library.list(),
  );
  tool(
    'open_draft',
    'Open saved work',
    'Reopen a private draft. For lessons, present the teaching material and current question, then wait for an answer.',
    z.strictObject({ id: versionShape.id }),
    true,
    async ({ id }) => {
      const draft = await library.preview(id);
      return draft.kind === 'lesson'
        ? {
            ...draft,
            tutoring: {
              mode: 'practice',
              guidance:
                'Explain the worked example, then ask one question and wait. If the learner wants a direct explanation, give it. Show options in order using the chat app’s built-in choice controls if available or a plain A, B, C list. For answer_private_lesson, pass the option id (a, b, c), the display letter (A, B, C), or the 0-based index. Never pass a 1-based position. Only record answers the learner supplied independently. Keep upNext in reserve until the learner answers. You can present it while saving, then confirm its target against the save result before recording another answer.',
            },
          }
        : draft;
    },
  );
  tool(
    'save_private_lesson',
    'Save a private lesson',
    'Build a private lesson or series on any topic. This is an obvious first step when the learner wants to start studying. Save or revise a private lesson when the learner asks to keep it. Revising an existing lesson keeps its answer count and next review date. For lessons planned as a sequence, reuse a unique series ID and its display title, and set each lesson’s position starting at 1, with any final assessment last. Give each lesson its own title. Use Markdown for headings, emphasis, lists and fenced code, and dollar-delimited LaTeX for math. For an enrolled course with prerequisites and tracked topic progress, use the course authoring workflow. Saving alone does not schedule review. Character limits are 160 for title, series ID and series title, 2000 for objective, 24000 for explanation and 6000 for workedExample. Include 1 to 20 questions with 2 to 8 options each. Each prompt, option and feedback allows 2000 characters. Diagnostic IDs allow 200 characters. The skill map allows 8000 characters, a 160 character topic and up to 10 skills with 80 characters per ID, label or topic ID.',
    z.strictObject({ ...edit, lesson: privateLesson }),
    false,
    async ({ existing, lesson }) => {
      const saved = await library.lesson(lesson, existing?.id, existing?.revision);
      return new DraftResponse(saved, await lessonOption(access, origin, saved, lesson.series?.id));
    },
  );
  tool(
    'answer_private_lesson',
    'Answer a private lesson question',
    'Record the learner’s answer and schedule review. option may be the option id (a, b, c), the display letter (A, B, C), or the 0-based index. An out-of-range or unknown value is rejected and lists the valid choices. A missed answer stays on the same question, returns feedback, and keeps the lesson in the review queue. Use this when the learner has opted into future review. Use the returned question and target for the next turn. If the save fails, reopen the draft. When passComplete is true, this pass is finished. If the lesson is in a series, nextLesson and nextStep name the next uncompleted lesson, or graduation guidance when the series is finished.',
    z.strictObject({
      ...versionShape,
      attempt: z.int().positive(),
      option: z.union([z.int().nonnegative(), z.string().trim().min(1).max(2000)]),
    }),
    false,
    ({ id, revision, attempt, option }) => library.answer(id, revision, attempt, option),
  );
  tool(
    'build_from_lesson',
    'Build a course from a lesson or series',
    'Create one private course draft with practice, review and a final assessment for each lesson. Supply exactly one of lessonId or seriesId. A series uses all your current lessons in position order. For one lesson you can also pass the id and revision returned by save_private_lesson. Use the returned draft id and revision with export_course.',
    z.object({
      lessonId: z.uuid().optional(),
      seriesId: seriesId.optional(),
      id: versionShape.id.optional(),
      revision: versionShape.revision.optional(),
    }),
    false,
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
    'course_extension_context',
    'Inspect a course for extension',
    'Read the course scope, numbered units, topic descriptions, domains and prerequisite edges to plan an extension. courseId is case-insensitive. Surrounding spaces are ignored. Use the course from the conversation or the current lesson. If the course is unclear, check course_progress and ask the learner only if the target is still unclear. Read academy://guides/build-a-course or call course_authoring_guide before drafting an extension.',
    z.strictObject({ courseId: courseExtensionInput.shape.courseId }),
    true,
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
        authoringGuideTool: 'course_authoring_guide',
      };
    },
  );
  tool(
    'extend_course',
    'Extend a course with new lessons',
    [
      'Save an agreed extension to the learner’s course. Requires a connection to a signed-in learner account.',
      'First inspect course_extension_context and read the section on extending a course in academy://guides/build-a-course, or call course_authoring_guide.',
      'Compare the request with existing lesson topics and descriptions. If it is already taught, point to the lesson and offer a follow-up that adds something new. For a one-off explanation and quiz, teach in chat and leave the course alone. Saved additions use spaced review.',
      'If the request seems unrelated to the course, explain the mismatch and ask whether to keep it here or study it separately. If a required prerequisite is missing or thinly covered, ask whether the learner already knows it or wants it included. Reuse any answers they already gave.',
      'Show the proposed topics in order, where they fit, and which prerequisites are already covered, assumed known, or would be added. Let the learner remove or change topics and wait for their approval of the resulting plan before writing or saving.',
      'If the learner drops a prerequisite they still need, offer a short refresher or narrow the new material to what they can study. If a new prerequisite or refresher belongs before a lesson they already completed, offer it as optional practice and preserve the existing lesson’s requirements.',
      'Send the courseVersion returned by course_extension_context for the plan. If the course changed, read it again and show any material changes to the topics, prerequisites or placement for approval before retrying.',
      'Write new concept, lesson and exercise YAML with reliable citations, practice and review questions, and a final assessment per topic. Register new sources in sources/index.yaml and cite them in lessons by link and page or section.',
      'Place topic groups before or after an existing or earlier added topic, or at a numbered unit’s start or end. Place prerequisites first. The validated extension is saved atomically. Read course_extension_context again to show the updated map.',
    ].join(' '),
    courseExtensionInput,
    false,
    async ({ courseVersion, ...extension }) => {
      if (!access.author) throw new DraftError(guestAuthoringMessage(origin));
      return extendCourse(access.db, access.userId, await loadBase(), extension, courseVersion);
    },
  );
  tool(
    'save_course_draft',
    'Edit a private course',
    'A guest or signed-in study connection can save a private course draft. An obvious first step for a single topic is to build a private lesson or series with save_private_lesson. Before drafting a full course, read academy://guides/build-a-course or call course_authoring_guide, and agree on the learner’s goal, starting knowledge, total study time, finish date and spaced review preference. If a skill diagnostic exists, use its levels as starting knowledge instead of asking again, go light on sub-skills at 4 or 5, and set their topic IDs so placement does not retest them. Reuse their answers. Send changed content-pack YAML files by relative path, or null to remove a file. A normal full course can be saved in one request. If a save is rejected as too large, send fewer files and continue with the returned ID and revision. Send an existing ID and revision to continue a draft. The response lists current validation issues, if any. Publishing still needs a signed-in account. A first sign-in keeps saved drafts.',
    z.strictObject({ ...edit, title: z.string().trim().min(1).max(160), files: fileChanges }),
    false,
    ({ title, files, existing }) => library.course(title, files, existing?.id, existing?.revision),
  );
  tool(
    'preview_course',
    'Preview course lessons',
    'List units in a saved course draft, or preview one course topic and its practice questions. Pass the course draft id from list_drafts or open_draft. This reads the current saved draft, returns that revision, and does not change learner progress.',
    z.object({
      id: versionShape.id,
      revision: versionShape.revision.optional(),
      topicId: z.string().min(1).max(160).optional(),
    }),
    true,
    ({ id, topicId }) => library.previewCourse(id, topicId),
  );
  tool(
    'export_course',
    'Check and export a course',
    'Validate the current revision and return the course pack as YAML files, keyed by their paths under content/.',
    version,
    true,
    ({ id, revision }) => library.checked(id, revision),
  );
  tool(
    'publish_course',
    'Open publishing approval',
    'Give the author the approval link. Only the signed-in author can publish the previewed revision from their browser. A guest draft stays saved and carries over on a first sign-in.',
    version,
    true,
    async ({ id, revision }) => {
      if (!access.author) throw new DraftError(guestPublishMessage(origin));
      await library.checked(id, revision);
      return new DraftResponse(
        {
          approvalUrl: new URL(`/api/drafts/${id}/preview/${revision}`, origin).href,
        },
        await publishOption(access, origin, id, revision),
      );
    },
  );
  tool(
    'submit_course_to_catalog',
    'Request catalog inclusion',
    'Submit an already published version for catalog review after author approval.',
    z.strictObject({ id: versionShape.id, version: versionShape.revision }),
    false,
    ({ id, version }) => library.submit(id, version),
    true,
  );
  tool(
    'delete_draft',
    'Delete a saved draft',
    'Permanently delete one of your private lessons or course drafts. Only a draft you own can be deleted. Deleting a published course draft also removes its public release.',
    z.object({ id: versionShape.id }),
    'delete',
    ({ id }) => library.deleteDraft(id),
  );
}
