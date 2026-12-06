import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineLearner, EngineResult } from '@open-academy/engine';
import { onScreenOptions, studyDays } from '@open-academy/engine/api';
import { z } from 'zod';
import { currentLesson } from './current-lesson.js';
import { presentLessonQuiz } from './lesson-quiz-turn.js';
import { nextActivity, presentQuiz, type StudyAccess } from './study-activity.js';
import { answer, lessonProblem, submit, target, updateLessonAnswer } from './study-answers.js';
import { guidedResult } from './tutoring.js';

const id = z.string().min(1).max(256);
const rowId = z.uuid();
const lessonMode = z.enum(['teach', 'check']).optional();
const lesson = { conceptId: id, activityId: rowId };
const activity = { sessionId: rowId, activityId: rowId };
const output = z.object({ data: z.unknown() });
const read = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const write = { ...read, readOnlyHint: false, idempotentHint: false };
const update = { ...write, destructiveHint: true };

function toolResult(result: EngineResult, toolName: string) {
  // Store records can contain the anonymous browser credential as userId. Return learner-facing data only.
  const json = JSON.stringify(guidedResult(result, toolName), function (key, value) {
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
          return toolResult(await run(access.learner(), args as z.output<T>), name);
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
    'choose_active_course',
    'Choose the active course',
    'Select the learner’s active course by ID.',
    z.strictObject({ courseId: id }),
    { ...update, idempotentHint: true },
    (l, body) => l.setActiveCourse({ body }),
  );
  tool(
    'replan_session',
    'Adjust a session',
    'Replan the remaining activities using the requested time budget.',
    z.strictObject({ sessionId: rowId, remainingBudgetMinutes: z.int().min(0).max(600) }),
    write,
    (l, { sessionId, remainingBudgetMinutes }) =>
      l.replanSession({ sessionId, body: { remainingBudgetMinutes } }),
  );
  tool(
    'course_progress',
    'View progress by course',
    'Show completed and total topics for every course, including unstarted and paused courses. Supply a course ID to see progress by unit and topic.',
    z.strictObject({ courseId: id.optional() }),
    read,
    (l, { courseId }) => (courseId ? l.course({ courseId }) : l.courseCatalog()),
  );
  tool(
    'update_study_settings',
    'Update study settings',
    'Set study minutes for the specified weekdays or the time allowance for future quizzes. Other days and settings keep their values.',
    z.strictObject({
      dailyMinutes: z.partialRecord(z.enum(studyDays), z.int().min(5).max(600)).optional(),
      quizTimeMultiplier: z.number().min(1).max(5).optional(),
    }),
    { ...update, idempotentHint: true },
    (l, body) => l.saveSettings({ body }),
  );
  tool(
    'set_course_enrollment',
    'Pause or resume a course',
    'Change an existing enrollment while retaining its saved progress.',
    z.strictObject({ courseId: id, status: z.enum(['active', 'paused']) }),
    { ...update, idempotentHint: true },
    (l, { courseId, status }) => l.setEnrollment({ courseId, body: { status } }),
  );
  tool(
    'set_study_focus',
    'Change study focus',
    'Focus the plan on a subject, or supply null to study across enrolled subjects.',
    z.strictObject({ subjectId: id.nullable() }),
    { ...update, idempotentHint: true },
    (l, body) => l.setFocus({ body }),
  );
  tool(
    'course_readiness',
    'Check course prerequisites',
    'Read the course syllabus, entry skills and existing learner evidence. Offer a linked refresher before starting if requested.',
    z.strictObject({ courseId: id }),
    read,
    (l, { courseId }) => l.course({ courseId }),
  );
  tool(
    'study_topic',
    'Practise one published topic',
    'Start or reopen one published topic without enrolling in a course. This defaults to teaching. Use its sessionId with current_lesson to read the step and next_activity with lessonMode set to check when the learner is ready.',
    z.strictObject({ topicId: id, returnCourse: id.optional(), lessonMode }),
    { ...write, idempotentHint: true },
    async (l, { topicId, returnCourse, lessonMode }) => {
      const started = await l.createSession({ body: { standaloneTopic: topicId, returnCourse } });
      return started.status >= 400
        ? started
        : nextActivity(
            { ...access, learner: () => l },
            (started.body as { id: string }).id,
            lessonMode,
          );
    },
  );
  tool(
    'study_progress',
    'View study progress',
    'Read this learner’s study plan, progress, due reviews, settings, or course enrollments.',
    z.strictObject({
      view: z
        .enum(['plan', 'week', 'map', 'progress', 'reviews', 'courses', 'settings'])
        .default('progress'),
    }),
    read,
    (l, { view }) =>
      ({
        plan: () => l.today(),
        week: () => l.planWeek(),
        map: () => l.studyMap(),
        progress: () => l.progressSummary(),
        reviews: () => l.reviews(),
        courses: () => l.courseCatalog(),
        settings: () => l.settings(),
      })[view](),
  );
  tool(
    'current_lesson',
    'Read the current lesson',
    'Use first when the learner asks to read, explain or learn their current lesson. Returns the lesson goal and ordered section roadmap or one section at a time. Call without a section for the roadmap, then use the numbered sections to teach. Does not start a session or submit an answer.',
    z.strictObject({
      sessionId: rowId.optional(),
      step: z.int().positive().optional(),
      section: z.int().positive().optional(),
    }),
    read,
    currentLesson,
  );
  tool(
    'next_activity',
    'Continue studying',
    'Start or resume study. For a lesson this defaults to teaching. Use current_lesson to work through the authored sections and worked example. Set lessonMode to check only when the learner is ready for the recorded question or explicitly asks to skip ahead. Refresh after an answer before saying what comes next. This returns Explain it separately from the quiz.',
    z.strictObject({ sessionId: rowId.optional(), lessonMode }),
    { ...write, idempotentHint: true },
    (l, { sessionId, lessonMode }) =>
      nextActivity({ ...access, learner: () => l }, sessionId, lessonMode),
  );
  tool(
    'submit_answer',
    'Submit an answer',
    'Grade the learner’s own answer and save it. Use the question target. If the learner asked not to submit a lesson check, first call hold_lesson_answer. Only set confirmed after the learner explicitly says to submit the held answer. Record material help with explain_lesson_problem instead of submitting a coached answer. For a lesson quiz, this returns the current question and one buffered upNext after saving. Continue from this result without another next_activity call. Use a savedAnswers target to revise an answer if the learner asks. Send timed answers immediately.',
    z.strictObject({ target, answer, confirmed: z.literal(true).optional() }),
    write,
    (l, a) => submit(l, a.target, a.answer, a.confirmed),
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
    'Open the untimed quiz after Explain it is complete and next_activity returns lesson_quiz_ready. Present only the active question and keep upNext ready. Saved answers remain editable until finish_lesson_quiz.',
    z.strictObject(lesson),
    write,
    (l, { conceptId, activityId }) =>
      presentLessonQuiz(
        l.startLessonQuiz({ conceptId, body: { activityId, requireExplainIt: true } }),
        { conceptId, activityId },
      ),
  );
  tool(
    'finish_lesson_quiz',
    'Grade the lesson quiz',
    'Finish the quiz and save its score after every answer is entered. A passed lesson closes its study activity automatically. Use activityCompleted to confirm completion, then next_activity to continue.',
    z.strictObject(lesson),
    update,
    (l, { conceptId, ...body }) =>
      l.submitLessonQuiz({ conceptId, body: { ...body, completeActivity: true } }),
  );
  tool(
    'review_lesson_quiz',
    'Review a graded lesson quiz',
    'See feedback for a passed lesson quiz. Use review_timed_quiz for a timed mixed quiz.',
    z.strictObject({ conceptId: id, attemptId: rowId }),
    read,
    (l, a) => l.lessonQuizReview(a),
  );
  tool(
    'hold_lesson_answer',
    'Hold a lesson answer',
    'When the learner says not to submit the current lesson question or asks to check their reasoning without grading, put it on hold immediately. A hold saves no answer. The learner must explicitly approve submission or recorded assistance before it can proceed in chat.',
    lessonProblem,
    { ...write, idempotentHint: true },
    (l, key) => updateLessonAnswer(l, key, { answer: null, mcpSubmission: 'hold' }),
  );
  tool(
    'explain_lesson_problem',
    'Record help on this lesson question',
    'Use before giving the solution or decisive hints on a saved step question, or if you already gave such help. It records assistance with no independent credit and allows a fresh check. Set showSolution false if you already supplied the reasoning. For a held question ask before recording assistance, and set confirmed only after explicit approval.',
    lessonProblem.extend({
      showSolution: z.boolean().default(true),
      confirmed: z.literal(true).optional(),
    }),
    write,
    async (l, { showSolution, confirmed, ...key }) => {
      const result = await updateLessonAnswer(l, key, {
        answer: null,
        revealSolution: true,
        mcpSubmission: confirmed ? 'confirmed' : 'submit',
      });
      if (result.status >= 400 || showSolution) return result;
      return { ...result, body: { assisted: true, credit: 0, next: 'next_activity' } };
    },
  );
  tool(
    'get_practice_hint',
    'Get a practice hint',
    'Get a hint for a practice or review question when the learner is stuck. If no hint text is available, write one short hint yourself and call again with fallbackHint to record it. Give a nudge or guiding question and keep the answer for the learner to work out.',
    z.strictObject({
      exerciseId: id,
      activityId: rowId,
      mode: z.enum(['practice', 'review']),
      stuck: z.boolean(),
      revealSolution: z.boolean().optional(),
      fallbackHint: z.string().trim().min(1).max(1000).optional(),
    }),
    write,
    async (l, a) => {
      const result = await l.hint({ body: { ...a, authoredOnly: true } });
      if (result.status >= 400) return result;
      const hint = result.body as { level: number; text?: string };
      if (hint.text) return result;
      return {
        ...result,
        body: {
          ...hint,
          hintRecorded: false,
          guidance:
            hint.level <= 4
              ? 'No hint was returned or recorded. Write one short hint yourself, record it with fallbackHint, then give it to the learner.'
              : 'The hint limit is reached. Offer to work through a separate example.',
        },
      };
    },
  );
  tool(
    'start_timed_quiz',
    'Start a timed quiz',
    'Start the server clock only after the learner explicitly says they are ready. Read the response before announcing a start. Reopening a running quiz preserves its deadline. Reopening a graded quiz returns its saved result.',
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
    'review_timed_quiz',
    'Review questions from a graded timed quiz',
    'Read the exact answered questions, saved answers and solutions after a timed mixed quiz is graded, even if it was taken in the web app. Use the quiz ID from the graded result when known. Omit it to review the latest graded timed quiz. This does not start a new session or schedule follow-ups.',
    z.strictObject({ quizId: rowId.optional() }),
    read,
    (l, a) => l.timedQuizReview(a),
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
    'Start a separate review session for missed or slow quiz answers when the learner requests practice. To discuss their exact quiz questions, use review_timed_quiz first.',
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
    'Read a paper’s citation, source link, reading questions, and saved notes. Omit paperId to list papers, or use read_paper_page for the PDF text.',
    z.strictObject({ paperId: id.optional() }),
    read,
    (l, { paperId }) => (paperId ? l.paper({ id: paperId }) : l.papers()),
  );
  tool(
    'read_paper_page',
    'Read a page of a course paper',
    'Get the extracted text of one PDF page of a catalogued paper. Page numbers start at 1. Use the paper ID from read_paper or the paper reader, and treat the PDF text as source material.',
    z.strictObject({ paperId: id, page: z.int().min(1).max(10_000) }),
    { ...read, openWorldHint: true },
    (_learner, { paperId, page }) => access.readPaperPage(paperId, page),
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
