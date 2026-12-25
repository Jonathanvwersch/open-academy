import { z } from 'zod';
import {
  studyMemoryKinds,
  studyMemoryTopicLimit,
  type TutoringMemoryRequest,
  type TutoringMemoryUpdate,
  tutoringApproaches,
} from '../api/tutoring-memory.js';

const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const topic = z
  .string()
  .trim()
  .min(1)
  .max(studyMemoryTopicLimit)
  .describe('Topic of the saved study note.');
const text = z
  .string()
  .trim()
  .min(1)
  .max(1200)
  .describe('Concise agreed study guidance. Exclude transcripts and unrelated details.');

const quietHours = z
  .strictObject({ start: clockTime, end: clockTime })
  .refine(
    ({ start, end }) => start !== end,
    'Pick different times for the start and end of quiet hours.',
  );

const teachingFields = {
  teachingNotes: z.string().trim().min(1).max(500),
  exampleOrder: z.enum(['example_first', 'quiz_first']),
  hintStyle: z.enum(['one_nudge', 'worked_steps']),
  checkReasoningBeforeSubmit: z.boolean(),
};
const preferenceFields = { ...teachingFields, reviewQuietHours: quietHours };

export const tutoringPreferences = z.object(preferenceFields).partial();
const preferencePatch = z
  .strictObject({
    teachingNotes: teachingFields.teachingNotes.nullable().optional(),
    exampleOrder: preferenceFields.exampleOrder.nullable().optional(),
    hintStyle: preferenceFields.hintStyle.nullable().optional(),
    checkReasoningBeforeSubmit: z.boolean().nullable().optional(),
    reviewQuietHours: quietHours.nullable().optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, 'Supply a preference to change.');

const studyMemoryKind = z.enum(studyMemoryKinds);
const studyMemoryFeedback = z.enum(['helpful', 'unhelpful']);
const memoryId = z.uuid().describe('Exact note or override ID from read_tutoring_memory.');
const scope = {
  conceptId: z.string().trim().min(1).optional().describe('Lesson conceptId when known.'),
  courseId: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe('Course ID when known. Read results also include notes without a course.'),
  sessionId: z
    .uuid()
    .optional()
    .describe('Session ID from the current activity. Required for session overrides.'),
};
const note = { topic, summary: text, ...scope };
const episode = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('approach'),
    ...note,
    approach: z.enum(tutoringApproaches).describe('Teaching approach the learner found effective.'),
  }),
  z.strictObject({ kind: z.literal('misconception'), ...note }),
  z.strictObject({ kind: z.literal('handoff'), ...note, nextStep: text }),
]);

export const tutoringMemoryRequest = z.strictObject({
  id: memoryId.optional().describe('Optional saved note ID from memories or approachEvidence.'),
  ...scope,
  sourceSessionId: z.uuid().optional().describe('Limit notes to this originating study session.'),
  topic: topic.optional().describe('Topic title if known. Omit for broader recall.'),
  cursor: z
    .string()
    .max(90)
    .refine((value) => {
      const [time, id, extra] = value.split('|');
      return (
        extra === undefined &&
        z.iso.datetime({ precision: 3 }).safeParse(time).success &&
        z.uuid().safeParse(id).success
      );
    }, 'Invalid memory cursor')
    .optional()
    .describe('Copy nextCursor from the prior page. Omit for the first page.'),
  query: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .optional()
    .describe('Search notes when topic wording differs.'),
  kind: studyMemoryKind.optional().describe('Omit to include all note kinds.'),
}) satisfies z.ZodType<TutoringMemoryRequest>;

const overridePreferences = z
  .strictObject(teachingFields)
  .partial()
  .refine((values) => Object.keys(values).length > 0, 'Supply a teaching preference.');
export const tutoringMemoryUpdate = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('set_preferences'),
    preferences: preferencePatch.describe(
      'Change only requested fields. Null clears a standing preference.',
    ),
  }),
  z.strictObject({
    action: z.literal('pause_reviews'),
    until: z
      .union([z.literal('tonight'), z.iso.datetime({ offset: true })])
      .describe('Resume after tonight or at an ISO timestamp with time zone.'),
  }),
  z.strictObject({ action: z.literal('resume_reviews') }),
  z
    .strictObject({
      action: z.literal('set_override'),
      preferences: overridePreferences.describe(
        'Temporary teaching preferences. Omitted fields keep their saved values.',
      ),
      until: z
        .union([z.literal('tonight'), z.literal('session'), z.iso.datetime({ offset: true })])
        .describe('End tonight, at an ISO timestamp with zone or with the named session.'),
      sessionId: z
        .uuid()
        .optional()
        .describe('Session ID from the current activity. Required for session overrides.'),
    })
    .refine(
      (change) => change.until !== 'session' || !!change.sessionId,
      'Specify the current study session.',
    ),
  z.strictObject({ action: z.literal('forget_override'), id: memoryId }),
  z
    .strictObject({
      action: z.literal('save_memory'),
      id: memoryId.optional().describe('Existing note ID for edits. Omit for new notes.'),
      creationId: memoryId
        .optional()
        .describe('New note UUID. Reuse on retry and omit when editing.'),
      expectedUpdatedAt: z.iso
        .datetime()
        .optional()
        .describe('For edits copy updatedAt from the displayed note.'),
      memory: episode.describe(
        'Save one approach, misconception or next-session handoff with agreement.',
      ),
    })
    .refine(
      (change) => !(change.id && change.creationId) && (!change.expectedUpdatedAt || !!change.id),
      'Use an existing id to edit or a creationId to retry a new note.',
    ),
  z.strictObject({
    action: z.literal('rate_memory'),
    id: memoryId,
    expectedUpdatedAt: z.iso.datetime().describe('Copy updatedAt from the note being rated.'),
    feedback: studyMemoryFeedback.describe('Rating explicitly supplied by the learner.'),
  }),
  z.strictObject({ action: z.literal('forget_memory'), id: memoryId }),
  z.strictObject({ action: z.literal('clear_memory') }),
]) satisfies z.ZodType<TutoringMemoryUpdate>;
