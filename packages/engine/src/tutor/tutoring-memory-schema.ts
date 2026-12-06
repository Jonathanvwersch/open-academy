import { z } from 'zod';
import {
  studyMemoryKinds,
  studyMemoryTopicLimit,
  type TutoringMemoryRequest,
  type TutoringMemoryUpdate,
  tutoringApproaches,
} from '../api/tutoring-memory.js';

const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const topic = z.string().trim().min(1).max(studyMemoryTopicLimit);
const text = z.string().trim().min(1).max(1200);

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
const memoryId = z.uuid();
const scope = {
  conceptId: z.string().trim().min(1).optional(),
  courseId: z.string().trim().min(1).optional(),
  sessionId: z.uuid().optional(),
};
const note = { topic, summary: text, ...scope };
const episode = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('approach'), ...note, approach: z.enum(tutoringApproaches) }),
  z.strictObject({ kind: z.literal('misconception'), ...note }),
  z.strictObject({ kind: z.literal('handoff'), ...note, nextStep: text }),
]);

export const tutoringMemoryRequest = z.strictObject({
  id: memoryId.optional(),
  ...scope,
  sourceSessionId: z.uuid().optional(),
  topic: topic.optional(),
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
    .optional(),
  query: z.string().trim().min(1).max(200).optional(),
  kind: studyMemoryKind.optional(),
}) satisfies z.ZodType<TutoringMemoryRequest>;

const overridePreferences = z
  .strictObject(teachingFields)
  .partial()
  .refine((values) => Object.keys(values).length > 0, 'Supply a teaching preference.');
export const tutoringMemoryUpdate = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('set_preferences'), preferences: preferencePatch }),
  z.strictObject({
    action: z.literal('pause_reviews'),
    until: z.union([z.literal('tonight'), z.iso.datetime({ offset: true })]),
  }),
  z.strictObject({ action: z.literal('resume_reviews') }),
  z
    .strictObject({
      action: z.literal('set_override'),
      preferences: overridePreferences,
      until: z.union([
        z.literal('tonight'),
        z.literal('session'),
        z.iso.datetime({ offset: true }),
      ]),
      sessionId: z.uuid().optional(),
    })
    .refine(
      (change) => change.until !== 'session' || !!change.sessionId,
      'Specify the current study session.',
    ),
  z.strictObject({ action: z.literal('forget_override'), id: memoryId }),
  z
    .strictObject({
      action: z.literal('save_memory'),
      id: memoryId.optional(),
      creationId: memoryId.optional(),
      expectedUpdatedAt: z.iso.datetime().optional(),
      memory: episode,
    })
    .refine(
      (change) => !(change.id && change.creationId) && (!change.expectedUpdatedAt || !!change.id),
      'Use an existing id to edit or a creationId to retry a new note.',
    ),
  z.strictObject({
    action: z.literal('rate_memory'),
    id: memoryId,
    expectedUpdatedAt: z.iso.datetime(),
    feedback: studyMemoryFeedback,
  }),
  z.strictObject({ action: z.literal('forget_memory'), id: memoryId }),
  z.strictObject({ action: z.literal('clear_memory') }),
]) satisfies z.ZodType<TutoringMemoryUpdate>;
