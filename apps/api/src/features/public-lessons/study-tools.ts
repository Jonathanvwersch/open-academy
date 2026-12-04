import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineLearner, EngineResult } from '@open-academy/engine';
import { onScreenOptions } from '@open-academy/engine/api';
import { z } from 'zod';
import { nextActivity, presentQuiz, type StudyAccess } from './study-activity.js';

const id = z.string().min(1).max(160);
const rowId = z.uuid();
const lesson = { conceptId: id, activityId: rowId };
const activity = { sessionId: rowId, activityId: rowId };
const practiceMode = z.enum(['practice', 'review', 'assessment']);
const target = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('lesson'), ...lesson, problemId: rowId }),
  z.strictObject({ kind: z.literal('lesson_quiz'), ...lesson, itemId: rowId }),
  z.strictObject({
    kind: z.literal('exercise'),
    exerciseId: id,
    activityId: rowId,
    mode: practiceMode,
    expectedAttempt: z.int().positive(),
  }),
  z.strictObject({
    kind: z.literal('timed_quiz'),
    quizId: rowId,
    position: z.int().nonnegative(),
    questionId: id,
  }),
  z.strictObject({ kind: z.literal('placement'), placementId: rowId, exerciseId: id }),
]);
const answerSchema = z.union([
  z.string().max(8000),
  z.number(),
  z.array(id).max(100),
  z.strictObject({ text: z.string().max(8000), metCriteria: z.array(id).max(100).optional() }),
  z.strictObject({ line: z.int().positive(), fixId: id }),
]);
const answer = answerSchema.describe(
  'Use the option ID (or an array of option IDs for multi-select), a number or expression, {line,fixId}, or {text,metCriteria?} for an explanation.',
);
const output = z.object({ data: z.unknown() });
const read = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const write = { ...read, readOnlyHint: false, idempotentHint: false };
const update = { ...write, destructiveHint: true };

function toolResult(result: EngineResult) {
  // Store records can contain the anonymous browser credential as userId. Return learner-facing data only.
  const json = JSON.stringify(result.body, function (key, value) {
    if (key === 'userId' || key === 'learnerId') return undefined;
    if (key === 'options' && Array.isArray(value) && this.id && this.prompt)
      return onScreenOptions(value, this.id);
    return value;
  });
  return {
    content: [{ type: 'text' as const, text: json ?? 'null' }],
    ...(result.status >= 400
      ? { isError: true }
      : { structuredContent: { data: JSON.parse(json ?? 'null') } }),
  };
}

async function submit(
  learner: EngineLearner,
  to: z.infer<typeof target>,
  answer: z.infer<typeof answerSchema>,
) {
  switch (to.kind) {
    case 'lesson':
      return learner.answerLessonProblem({ conceptId: to.conceptId, body: { ...to, answer } });
    case 'lesson_quiz':
      return learner.answerLessonQuiz({ conceptId: to.conceptId, body: { ...to, answer } });
    case 'exercise':
      return learner.exerciseAttempt({ body: { ...to, answer } });
    case 'timed_quiz':
      return presentQuiz(
        learner.answerTimedQuiz({
          quizId: to.quizId,
          body: { position: to.position, questionId: to.questionId, answer },
        }),
      );
    case 'placement':
      return learner.placementAnswer({
        placementId: to.placementId,
        body: { exerciseId: to.exerciseId, answer },
      });
  }
}

export function registerStudyTools(server: McpServer, access: StudyAccess) {
  function tool<T extends z.ZodObject>(
    name: string,
    title: string,
    description: string,
    schema: T,
    annotations: typeof read,
    run: (learner: EngineLearner, args: z.output<T>) => Promise<EngineResult>,
  ) {
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: schema as z.ZodObject,
        outputSchema: output,
        annotations,
        _meta: { securitySchemes: [{ type: 'oauth2', scopes: ['study'] }] },
      },
      async (args) => {
        try {
          return toolResult(await run(access.learner(), args as z.output<T>));
        } catch {
          console.error('Academy study tool unavailable', name);
          return {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text: 'Academy could not load the saved study state. Reopen the current activity before submitting again.',
              },
            ],
          };
        }
      },
    );
  }
  tool(
    'study_progress',
    'View study progress',
    'Read this learner’s study plan, progress, due reviews, settings, or course enrollments.',
    z.strictObject({
      view: z.enum(['plan', 'progress', 'reviews', 'courses', 'settings']).default('progress'),
    }),
    read,
    (l, { view }) =>
      ({
        plan: () => l.today(),
        progress: () => l.progressSummary(),
        reviews: () => l.reviews(),
        courses: () => l.courseCatalog(),
        settings: () => l.settings(),
      })[view](),
  );
  tool(
    'next_activity',
    'Continue studying',
    'Start or resume the current study session. Returns the next lesson step, review question, or a timed quiz invitation. Ask the learner each question before submitting an answer.',
    z.strictObject({}),
    { ...write, idempotentHint: true },
    (l) => nextActivity({ ...access, learner: () => l }),
  );
  tool(
    'submit_answer',
    'Submit an answer',
    'Grade the learner’s answer and save it to their progress. Use the target from the question. For a timed quiz use its ID, question position and exercise ID. Send timed answers immediately.',
    z.strictObject({ target, answer }),
    write,
    (l, a) => submit(l, a.target, a.answer),
  );
  tool(
    'advance_activity',
    'Continue an activity',
    'Move past a finished lesson stage, mark a reading as read, or mark an ungraded activity complete. Use the action returned by next_activity.',
    z.strictObject({
      ...activity,
      action: z.enum(['continue', 'after_final', 'read', 'complete']),
    }),
    update,
    (l, { sessionId, activityId, action }) =>
      action === 'continue' || action === 'after_final'
        ? l.continueActivity({
            sessionId,
            activityId,
            body: action === 'after_final' ? { after: 'final' } : {},
          })
        : l.activityProgress({
            sessionId,
            activityId,
            body: action === 'read' ? { lessonViewed: true } : { complete: true },
          }),
  );
  tool(
    'practice_lesson_step',
    'Practice a lesson step',
    'Open an extra practice question for a previously studied step, including review required before a lesson quiz retake.',
    z.strictObject({ ...lesson, pointId: id, warmup: z.boolean().optional() }),
    write,
    (l, { conceptId, ...body }) => l.practiceLessonPoint({ conceptId, body }),
  );
  tool(
    'start_lesson_quiz',
    'Start the lesson quiz',
    'Open the untimed end-of-lesson questions once the lesson steps are finished.',
    z.strictObject(lesson),
    write,
    (l, { conceptId, ...body }) => l.startLessonQuiz({ conceptId, body }),
  );
  tool(
    'finish_lesson_quiz',
    'Grade the lesson quiz',
    'Finish the current lesson quiz and save its score. Submit after the learner answers the items.',
    z.strictObject(lesson),
    update,
    (l, { conceptId, ...body }) => l.submitLessonQuiz({ conceptId, body }),
  );
  tool(
    'review_lesson_quiz',
    'Review a graded lesson quiz',
    'See feedback for a finished quiz attempt, including the learner’s answers.',
    z.strictObject({ conceptId: id, attemptId: rowId }),
    read,
    (l, a) => l.lessonQuizReview(a),
  );
  tool(
    'get_practice_hint',
    'Get a practice hint',
    'Request the next authored hint for a practice exercise. A review requires the learner to say they are stuck. Using a hint is recorded.',
    z.strictObject({
      exerciseId: id,
      activityId: rowId,
      mode: z.enum(['practice', 'review']),
      stuck: z.boolean(),
    }),
    write,
    (l, a) => l.hint({ body: a }),
  );
  tool(
    'start_timed_quiz',
    'Start a timed quiz',
    'Start the server clock only after the learner explicitly says they are ready. Returns a deadline, server time, and the first question. Reopening the same quiz preserves its deadline.',
    z.strictObject({ ...activity, confirmed: z.literal(true) }),
    { ...write, idempotentHint: true },
    (l, { sessionId, activityId }) =>
      presentQuiz(l.startTimedQuiz({ body: { sessionId, activityId } })),
  );
  tool(
    'timed_quiz_status',
    'Check a timed quiz',
    'Read the current question, server time, deadline, or final score. Reading never starts or extends the timer.',
    z.strictObject({ quizId: rowId }),
    read,
    (l, a) => presentQuiz(l.timedQuiz(a)),
  );
  tool(
    'finish_timed_quiz',
    'Finish a timed quiz',
    'Finalize the timed quiz and save its score when time expires, all items are answered, or the learner asks to finish early.',
    z.strictObject({ quizId: rowId }),
    { ...update, idempotentHint: true },
    (l, a) => presentQuiz(l.finalizeTimedQuiz(a)),
  );
  tool(
    'start_quiz_followups',
    'Study missed quiz topics',
    'Schedule review questions for missed topics from a graded timed quiz.',
    z.strictObject({ quizId: rowId }),
    write,
    (l, a) => l.timedQuizFollowUps(a),
  );
  tool(
    'retake_timed_quiz',
    'Start a timed retake',
    'Start the clock on an eligible retake after the learner says they are ready.',
    z.strictObject({ quizId: rowId, confirmed: z.literal(true) }),
    write,
    (l, { quizId }) => presentQuiz(l.retakeTimedQuiz({ quizId })),
  );
  tool(
    'set_quiz_time',
    'Set quiz time allowance',
    'Set this learner’s time multiplier for future quizzes. A running quiz keeps its original deadline.',
    z.strictObject({ multiplier: z.number().min(1).max(5) }),
    { ...update, idempotentHint: true },
    (l, { multiplier }) => l.saveSettings({ body: { quizTimeMultiplier: multiplier } }),
  );
  tool(
    'end_session',
    'End this study session',
    'Close the current session and keep completed work when the learner is finished for now.',
    z.strictObject({ sessionId: rowId }),
    { ...update, idempotentHint: true },
    (l, a) => l.endSession(a),
  );
  tool(
    'start_course',
    'Start a course',
    'Enroll this learner in a course from its first topic.',
    z.strictObject({ courseId: id }),
    write,
    (l, { courseId }) => l.startCourse({ courseId, body: { method: 'beginning' } }),
  );
  tool(
    'start_placement',
    'Start a placement check',
    'Start or resume a placement check for a chosen course.',
    z.strictObject({ courseId: id }),
    write,
    (l, a) => l.startPlacement({ body: a }),
  );
  tool(
    'placement_question',
    'Get a placement question',
    'Read the next placement question, or the result once the diagnostic is complete.',
    z.strictObject({ placementId: rowId }),
    { ...write, idempotentHint: true },
    async (l, a) => {
      const next = await l.placementNext(a);
      return next.status === 200 && (next.body as { complete?: boolean }).complete
        ? l.placementResults(a)
        : next;
    },
  );
  tool(
    'placement_unknown',
    'Mark a placement answer unknown',
    'Record that the learner does not know this placement question.',
    z.strictObject({ placementId: rowId, exerciseId: id }),
    write,
    (l, { placementId, exerciseId }) =>
      l.placementAnswer({ placementId, body: { exerciseId, dontKnow: true } }),
  );
  tool(
    'read_paper',
    'Read a course paper',
    'Read a paper’s citation, source link, reading questions, and saved notes. Omit paperId to list papers.',
    z.strictObject({ paperId: id.optional() }),
    read,
    (l, { paperId }) => (paperId ? l.paper({ id: paperId }) : l.papers()),
  );
  tool(
    'save_paper_notes',
    'Save paper notes',
    'Save notes keyed by reading question ID and the last page reached.',
    z.strictObject({
      paperId: id,
      lastPage: z.int().positive(),
      notes: z.record(id, z.string().max(4000)),
    }),
    { ...update, idempotentHint: true },
    (l, { paperId, ...body }) => l.savePaperProgress({ id: paperId, body }),
  );
  tool(
    'submit_paper_summary',
    'Submit a paper summary',
    'Save the learner’s summary and complete a paper reading activity.',
    z.strictObject({
      paperId: id,
      activityId: rowId.optional(),
      summary: z.string().min(1).max(4000),
    }),
    update,
    (l, { paperId, ...body }) => l.submitPaperSummary({ id: paperId, body }),
  );
  tool(
    'read_project',
    'Read a course project',
    'Read project tasks, acceptance criteria and reflection questions. Omit projectId to list projects.',
    z.strictObject({ projectId: id.optional() }),
    read,
    (l, { projectId }) => (projectId ? l.project({ id: projectId }) : l.projects()),
  );
  tool(
    'submit_project',
    'Submit project results',
    'Record results from the learner’s local project verifier. Supply its emitted tests and metrics.',
    z.strictObject({
      project: id,
      version: z.int(),
      tests: z
        .array(z.strictObject({ id, passed: z.boolean(), message: z.string().max(2000) }))
        .max(100),
      metrics: z.record(id, z.number()),
      generated_at: z.string().max(64),
    }),
    write,
    (l, body) => l.submitProjectResults({ id: body.project, body }),
  );
}
