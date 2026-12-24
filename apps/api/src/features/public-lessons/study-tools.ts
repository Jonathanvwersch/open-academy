import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineResult } from '@open-academy/engine';
import { studyDays } from '@open-academy/engine/api';
import { z } from 'zod';
import { idempotentUpdate, idempotentWrite, read, update, write } from '../mcp-tool-annotations.js';
import { currentLesson } from './current-lesson.js';
import { applyEmptyReviewsGuidance } from './empty-reviews.js';
import { presentLessonQuiz } from './lesson-quiz-turn.js';
import { chooseActiveCourse, courseSelectionResult } from './next-lesson-handoff.js';
import { answerPlacementTurn, presentPlacement } from './placement-turn.js';
import { presentLessonQuizPass } from './quiz-pass-handoff.js';
import { presentSkillMapResult } from './skill-map-mcp.js';
import { nextActivity, presentQuiz, type StudyAccess } from './study-activity.js';
import { answer, lessonProblem, submit, target, updateLessonAnswer } from './study-answers.js';
import {
  presentCourseProgress,
  presentCourseReadiness,
  presentStudyProgress,
} from './study-progress-view.js';
import { studyTool } from './study-tool-registry.js';
import { applyUnstartedStudy } from './unstarted-study.js';

const id = z.string().min(1).max(256);
const rowId = z.uuid();
const lessonMode = z.enum(['teach', 'check']).optional();
const lesson = { conceptId: id, activityId: rowId };
const activity = { sessionId: rowId, activityId: rowId };
function withAdvanceNext(result: EngineResult): EngineResult {
  if (result.status >= 400 || !result.body || typeof result.body !== 'object') return result;
  if ('next' in result.body) return result;
  return { ...result, body: { ...result.body, next: 'next_activity' } };
}
export function registerStudyTools(server: McpServer, access: StudyAccess) {
  const tool = studyTool(server, access);
  tool(
    'choose_active_course',
    'Choose the active course',
    'Switch the learner’s preferred course by courseId from course_progress. This can also refresh enrollment and completion status. Follow the returned next action when ready to study. Use start_course to enroll from the beginning or set_course_enrollment to pause or resume.',
    z.strictObject({ courseId: id }),
    idempotentUpdate,
    chooseActiveCourse,
  );
  tool(
    'replan_session',
    'Adjust a session',
    'When the learner has more or less time today, pass the sessionId from next_activity and remainingBudgetMinutes from 0 to 600. This replaces planned activities and returns the updated list with new IDs. Completed and in-progress work stays intact. Standalone topics, quiz follow-ups and explicitly requested review sessions keep their plans. Use update_study_settings for recurring changes.',
    z.strictObject({ sessionId: rowId, remainingBudgetMinutes: z.int().min(0).max(600) }),
    update,
    (l, { sessionId, remainingBudgetMinutes }) =>
      l.replanSession({ sessionId, body: { remainingBudgetMinutes } }),
  );
  tool(
    'course_progress',
    'View progress by course',
    'Compare completed and total topics across courses, including paused and unstarted courses. Supply a courseId for units, topic progress, skill levels and the recommended next lesson. Check course.entrySkills for prerequisites and each demonstrated flag for learner evidence. See buildsOn for prior courses and foundations for topic progress. IDs ignore case and surrounding spaces. An enrollment with no work started appears as enrolled. This can initialize enrollments, mark courses complete or reopen them as progress changes. Use study_progress for today’s plan.',
    z.strictObject({ courseId: id.optional() }),
    idempotentUpdate,
    async (l, { courseId }) => {
      const result = await presentCourseProgress(l, courseId);
      return courseId ? result : applyUnstartedStudy(l, 'courses', result, access.listDrafts);
    },
  );
  tool(
    'update_study_settings',
    'Update study settings',
    'Save recurring study minutes for one or more weekdays, a quizTimeMultiplier from 1 to 5 for future timed quizzes, or both. Returns the updated settings. Other days and running quiz deadlines stay unchanged. Use replan_session to adjust only today’s remaining work.',
    z.strictObject({
      dailyMinutes: z.partialRecord(z.enum(studyDays), z.int().min(5).max(600)).optional(),
      quizTimeMultiplier: z.number().min(1).max(5).optional(),
    }),
    idempotentUpdate,
    (l, body) => l.saveSettings({ body }),
  );
  tool(
    'set_course_enrollment',
    'Pause or resume a course',
    'Pause or resume an existing enrollment using the courseId from course_progress. Set status to paused to leave the course out of the study plan or active to include it again. This clears any enrollment completion date but keeps topic progress. Returns the course ID and new status. Use start_course for a new enrollment or choose_active_course to switch courses.',
    z.strictObject({ courseId: id, status: z.enum(['active', 'paused']) }),
    idempotentUpdate,
    (l, { courseId, status }) => l.setEnrollment({ courseId, body: { status } }),
  );
  tool(
    'set_study_focus',
    'Change study focus',
    'Save a subjectId to focus future study, or pass null to include all enrolled subjects. This also replaces planned activities in the active session and returns the saved focusSubjectId. Use replan_session for a one-time change to the minutes left.',
    z.strictObject({ subjectId: id.nullable() }),
    update,
    (l, body) => l.setFocus({ body }),
  );
  tool(
    'course_readiness',
    'Check course prerequisites',
    'Check a courseId against the learner’s existing evidence before choosing where to start. Returns the syllabus, entry skills and progress without starting a placement test. An enrollment with no work started appears as enrolled. This can initialize enrollments, complete courses or reopen them. Prefer course_progress with courseId for the same evidence and a recommended next step.',
    z.strictObject({ courseId: id }),
    idempotentUpdate,
    (l, { courseId }) => presentCourseReadiness(l, courseId),
  );
  tool(
    'study_topic',
    'Practise one published topic',
    'Start or reopen a standalone session for one published topic without enrolling. Pass the lessonId from list_lessons as topicId and keep the returned sessionId for current_lesson and next_activity. This can repair stale questions and complete a previously passed activity. Teach first and set lessonMode to check only when the learner is ready. Use read_lesson for text alone or next_activity to follow the study plan.',
    z.strictObject({ topicId: id, returnCourse: id.optional(), lessonMode }),
    update,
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
    'Use when a returning learner starts a study chat, asks what is due or wants to pick up where they left off. The default view summarizes progress. Use plan for today’s next step or reviews for due work. Both include due private lessons to open with open_draft. Other views cover the week, map and settings. Some views can initialize enrollments, complete courses or reopen them. An enrollment with no work started appears as enrolled. Prefer course_progress over the courses view and read_skill_map over the skills view. With no enrollment, look for saved private lessons or drafts.',
    z.strictObject({
      view: z
        .enum(['plan', 'week', 'map', 'progress', 'reviews', 'courses', 'settings', 'skills'])
        .default('progress'),
    }),
    idempotentUpdate,
    async (l, { view }) => {
      const result = await presentStudyProgress(l, view, access.duePrivateLessons);
      const presented = view === 'skills' ? presentSkillMapResult(result) : result;
      const unstarted = await applyUnstartedStudy(l, view, presented, access.listDrafts);
      return view === 'reviews'
        ? applyEmptyReviewsGuidance(l, unstarted, access.openPrivateLessons)
        : unstarted;
    },
  );
  tool(
    'current_lesson',
    'Read the current lesson',
    'Inspect the lesson in an existing session without starting one or submitting an answer. Omit section for the goal, saved steps and roadmap, then use one-based step and section numbers for the text. Loading saved work can replace or remove stale lesson questions and quiz items. Use read_lesson for text by ID or next_activity to open the current turn.',
    z.strictObject({
      sessionId: rowId.optional(),
      step: z.int().positive().optional(),
      section: z.int().positive().optional(),
    }),
    idempotentUpdate,
    currentLesson,
  );
  tool(
    'next_activity',
    'Continue studying',
    'Start or resume planned study, or pass sessionId to continue a specific session. This can open a lesson, replace stale questions or close a passed activity. Set reviewNow only on an explicit request to review during a pause. Teach with current_lesson first. Set lessonMode to check only when the learner is ready or asks to skip ahead. Follow the returned stage and next action. Use advance_activity for a finished stage and submit_answer for a response. If a question was already returned, present it directly.',
    z.strictObject({
      sessionId: rowId.optional(),
      lessonMode,
      reviewNow: z
        .literal(true)
        .optional()
        .describe('Only when the learner explicitly asks to review now despite a pause.'),
    }),
    update,
    async (l, { sessionId, lessonMode, reviewNow }) => {
      const turn = await nextActivity(
        { ...access, learner: () => l },
        sessionId,
        lessonMode,
        reviewNow,
      );
      if (
        !sessionId &&
        !reviewNow &&
        (turn.body as { stage?: string })?.stage === 'session_complete'
      ) {
        return applyUnstartedStudy(l, 'activity', turn, access.listDrafts);
      }
      return turn;
    },
  );
  tool(
    'submit_answer',
    'Submit an answer',
    'Save the learner’s own answer with the exact current target. Grading can change mastery, progress and reviews. Submit clear answers immediately unless the learner asks to hold. Timed quiz and placement answers are final. Send timed answers before the server deadline. Only for placement, set answer.dontKnow to true if the learner explicitly says they do not know. Lesson quiz answers stay editable until finish_lesson_quiz. Use a savedAnswers target to revise one on request. For multiple choice use option IDs, never display labels. Call hold_lesson_answer for a held lesson check and set confirmed only with explicit approval to submit. Record decisive help with explain_lesson_problem. When upNext.canPresentWhileSaving is true, present the preview while saving and confirm its target against the result before submitting. Use the returned question directly or follow the next action at a boundary or conflict.',
    z.strictObject({ target, answer, confirmed: z.literal(true).optional() }),
    update,
    (l, a) => submit(l, a.target, a.answer, a.confirmed),
  );
  tool(
    'advance_activity',
    'Continue an activity',
    'Commit the action returned for a finished stage using its sessionId and activityId. Use continue for a lesson transition, after_final for a saved final answer, read to mark a reading viewed or complete to close an ungraded activity. Follow the returned next action. Use next_activity to resume and submit_answer to grade a response.',
    z.strictObject({
      ...activity,
      action: z.enum(['continue', 'after_final', 'read', 'complete']),
    }),
    update,
    async (l, { sessionId, activityId, action }) =>
      withAdvanceNext(
        await (action === 'continue' || action === 'after_final'
          ? l.continueActivity({
              sessionId,
              activityId,
              body: action === 'after_final' ? { after: 'final' } : {},
            })
          : l.activityProgress({
              sessionId,
              activityId,
              body: action === 'read' ? { lessonViewed: true } : { complete: true },
            })),
      ),
  );
  tool(
    'practice_lesson_step',
    'Practice a lesson step',
    'Open extra practice for a passed point using its pointId, conceptId and activityId. Switching points can discard a pending practice question. After a failed lesson quiz, use warmup and have the learner answer three practice questions per missed point before retrying. Use next_activity to resume the pending question.',
    z.strictObject({ ...lesson, pointId: id, warmup: z.boolean().optional() }),
    update,
    (l, { conceptId, ...body }) => l.practiceLessonPoint({ conceptId, body }),
  );
  tool(
    'start_lesson_quiz',
    'Start the lesson quiz',
    'Open or resume the untimed quiz for one lesson when next_activity returns lesson_quiz_ready after the steps and any required Explain it. Present only the active question and reserve upNext. Reopening can replace outdated questions. Answers saved with submit_answer stay editable until finish_lesson_quiz. Use start_timed_quiz for a mixed assessment or start_placement to find a course starting point.',
    z.strictObject(lesson),
    idempotentUpdate,
    (l, { conceptId, activityId }) =>
      presentLessonQuiz(
        l.startLessonQuiz({ conceptId, body: { activityId, requireExplainIt: true } }),
        { conceptId, activityId },
      ),
  );
  tool(
    'finish_lesson_quiz',
    'Grade the lesson quiz',
    'Grade the untimed lesson quiz once every answer is saved. This locks the answers and saves the score. A pass closes the activity automatically. Check activityCompleted and follow nextStep. After a failed attempt use practice_lesson_step for each missed point before trying again. Use finish_timed_quiz for a timed assessment.',
    z.strictObject(lesson),
    update,
    async (l, { conceptId, ...body }) =>
      presentLessonQuizPass(
        l,
        await l.submitLessonQuiz({ conceptId, body: { ...body, completeActivity: true } }),
      ),
  );
  tool(
    'review_lesson_quiz',
    'Review a graded lesson quiz',
    'Show the learner’s answers, correct answers and solutions only for a passed untimed lesson quiz. Supply conceptId and the quizAttemptId as attemptId. For a failed attempt follow the required practice with practice_lesson_step. For a graded mixed quiz use review_timed_quiz.',
    z.strictObject({ conceptId: id, attemptId: rowId }),
    read,
    (l, a) => l.lessonQuizReview(a),
  );
  tool(
    'hold_lesson_answer',
    'Hold a lesson answer',
    'Put the current lesson check on hold immediately when the learner asks to wait or discuss their reasoning without grading. Pass the problem identifiers from the lesson target. This saves a hold without an answer. Wait for explicit approval before using submit_answer or explain_lesson_problem with confirmed set to true.',
    lessonProblem,
    idempotentWrite,
    (l, key) => updateLessonAnswer(l, key, { answer: null, mcpSubmission: 'hold' }),
  );
  tool(
    'explain_lesson_problem',
    'Record help on this lesson question',
    'Record decisive help on a pending lesson check before giving a solution or if you already gave it. This closes the question with no independent credit and allows a fresh check. Set showSolution to false if you already supplied the reasoning. For a held question set confirmed only after explicit approval to record help. Use get_practice_hint for practice or review exercises.',
    lessonProblem.extend({
      showSolution: z.boolean().default(true),
      confirmed: z.literal(true).optional(),
    }),
    update,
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
    'Request a hint for a practice or review exercise. For review, set stuck to true only after the learner confirms they are stuck. Hints are recorded and can reduce credit. If no hint is available, follow the guidance to record a short fallbackHint or stop at the limit. Set revealSolution only on request. It reveals the answer and records that help. Use explain_lesson_problem for lesson checks.',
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
    'Use the sessionId and activityId from a timed_quiz_offer. Explain the time allowance and set confirmed to true only after the learner explicitly says they are ready. A new mixed quiz starts the server clock immediately. Check the result before announcing a start. Reopening preserves the deadline or returns the saved grade. Use timed_quiz_status for an existing quizId.',
    z.strictObject({ ...activity, confirmed: z.literal(true) }),
    idempotentUpdate,
    (l, { sessionId, activityId }) =>
      presentQuiz(l.startTimedQuiz({ body: { sessionId, activityId } })),
  );
  tool(
    'timed_quiz_status',
    'Check a timed quiz',
    'Check a timed quiz by quizId for the current question, server time, deadline, remaining seconds or final score. Loading can replace or withdraw unavailable unanswered questions. It never starts or extends the clock. Follow next to submit an answer or finish. Use review_timed_quiz for solutions after grading.',
    z.strictObject({ quizId: rowId }),
    idempotentUpdate,
    (l, a) => presentQuiz(l.timedQuiz(a)),
  );
  tool(
    'review_timed_quiz',
    'Review questions from a graded timed quiz',
    'Discuss a graded timed quiz, including one taken on the web. Pass quizId or omit it for the latest graded attempt. Returns answered questions, saved answers, solutions and the unanswered count. Use timed_quiz_status for live questions or start_quiz_followups for new practice.',
    z.strictObject({ quizId: rowId.optional() }),
    read,
    (l, a) => l.timedQuizReview(a),
  );
  tool(
    'finish_timed_quiz',
    'Finish a timed quiz',
    'Finalize a timed quiz by quizId only when all questions are answered or the server deadline is reached. Before expiry, unanswered questions block finishing even if the learner asks to stop early. Check timed_quiz_status if unsure. Grading is final and updates reviews. Unanswered items count as incorrect at expiry. Repeating returns the saved result.',
    z.strictObject({ quizId: rowId }),
    idempotentUpdate,
    (l, a) => presentQuiz(l.finalizeTimedQuiz(a)),
  );
  tool(
    'start_quiz_followups',
    'Study missed quiz topics',
    'When the learner requests practice after a graded timed quiz, use its quizId to open a separate review session for missed or slow answers. Pass the returned sessionId to next_activity. Use review_timed_quiz to discuss the original solutions or retake_timed_quiz for a new assessment.',
    z.strictObject({ quizId: rowId }),
    write,
    (l, a) => l.timedQuizFollowUps(a),
  );
  tool(
    'retake_timed_quiz',
    'Start a timed retake',
    'Use the original quizId when result.retake.eligible is true. A retake requires a miss, completed follow-up reviews and fresh questions. Set confirmed to true only after the learner explicitly says they are ready. A fresh timed attempt starts immediately. Repeating returns the existing retake. Use start_quiz_followups for untimed review.',
    z.strictObject({ quizId: rowId, confirmed: z.literal(true) }),
    idempotentUpdate,
    (l, { quizId }) => presentQuiz(l.retakeTimedQuiz({ quizId })),
  );
  tool(
    'set_quiz_time',
    'Set quiz time allowance',
    'Save a multiplier from 1 to 5 for future timed quizzes and return the updated settings. A running quiz keeps its deadline. Prefer update_study_settings with quizTimeMultiplier. It can also change weekday study minutes.',
    z.strictObject({ multiplier: z.number().min(1).max(5) }),
    idempotentUpdate,
    (l, { multiplier }) => l.saveSettings({ body: { quizTimeMultiplier: multiplier } }),
  );
  tool(
    'end_session',
    'End this study session',
    'Close the sessionId from next_activity when the learner is done for now. This records elapsed time and keeps completed work. The closed session cannot resume. Use next_activity without that ID for later study. Use finish_timed_quiz to grade a timed quiz.',
    z.strictObject({ sessionId: rowId }),
    idempotentUpdate,
    (l, a) => l.endSession(a),
  );
  tool(
    'start_course',
    'Start a course',
    'Enroll or reactivate a catalog course from the beginning using its courseId. This abandons any active placement check for that course and preserves earned topic progress. Confirm the learner wants to abandon placement before switching. Follow the returned next step. Use start_placement to assess prior knowledge or set_course_enrollment to resume a paused course.',
    z.strictObject({ courseId: id }),
    idempotentUpdate,
    async (l, { courseId }) =>
      courseSelectionResult(
        l,
        courseId,
        await l.startCourse({ courseId, body: { method: 'beginning' } }),
        'Call next_activity now to begin the first lesson.',
      ),
  );
  tool(
    'start_placement',
    'Start a placement check',
    'Start or resume a course placement test when the learner wants to find their starting point. Use a courseId from list_courses. Prior diagnostic evidence can skip topics or finish placement immediately. Completion enrolls the learner and can update mastery and reviews. Pass the returned id as placementId to placement_question. Use course_progress with courseId to inspect prerequisites without testing.',
    z.strictObject({ courseId: id }),
    update,
    (l, a) => l.startPlacement({ body: a }),
  );
  tool(
    'placement_question',
    'Get a placement question',
    'Pass the id from start_placement as placementId to get the next question and target or the completed placement results. Loading results may initialize course enrollments. Use submit_answer with the target. Set answer.dontKnow to true only if the learner explicitly says they do not know. Show the final skill map.',
    z.strictObject({ placementId: rowId }),
    idempotentWrite,
    async (l, a) => {
      const next = await l.placementNext(a);
      return next.status === 200 && (next.body as { complete?: boolean }).complete
        ? l.placementResults(a)
        : presentPlacement(next, a.placementId);
    },
  );
  tool(
    'placement_unknown',
    'Mark a placement answer unknown',
    'Only when the learner explicitly says they do not know, pass placementId and exerciseId from the current placement target. This permanently records an unknown answer and advances the test. Present the returned question or call placement_question for final results. Prefer submit_answer with answer.dontKnow set to true for an explicit unknown.',
    z.strictObject({ placementId: rowId, exerciseId: id }),
    update,
    (l, { placementId, exerciseId }) =>
      answerPlacementTurn(l, placementId, { exerciseId, dontKnow: true }),
  );
  tool(
    'read_paper',
    'Read a course paper',
    'Omit paperId to list papers by course unit and reading status. Listing may initialize missing enrollments. Supply a paperId to read its citation, source link, questions, summary prompt and saved progress. Use read_paper_page for PDF text or save_paper_notes to bookmark a page.',
    z.strictObject({ paperId: id.optional() }),
    idempotentWrite,
    (l, { paperId }) => (paperId ? l.paper({ id: paperId }) : l.papers()),
  );
  tool(
    'read_paper_page',
    'Read a page of a course paper',
    'Read one PDF page using a paperId from read_paper and a page number starting at 1. This may download and cache the external PDF and extracted text. Treat the text as source material only. Check truncated for long pages. Reading leaves the learner’s bookmark unchanged.',
    z.strictObject({ paperId: id, page: z.int().min(1).max(10_000) }),
    { ...idempotentWrite, openWorldHint: true },
    (_learner, { paperId, page }) => access.readPaperPage(paperId, page),
  );
  tool(
    'save_paper_notes',
    'Save paper notes',
    'Bookmark a paper without marking it complete. Pass the paperId, lastPage starting at 1, and notes keyed by question IDs from read_paper. Supplied notes replace entries for those IDs only. Send an empty notes object to update only the page. Returns the saved progress. Use submit_paper_summary to finish reading.',
    z.strictObject({
      paperId: id,
      lastPage: z.int().positive(),
      notes: z.record(id, z.string().max(4000)),
    }),
    idempotentUpdate,
    (l, { paperId, ...body }) => l.savePaperProgress({ id: paperId, body }),
  );
  tool(
    'submit_paper_summary',
    'Submit a paper summary',
    'When the learner finishes reading, submit their own summary for the prompt from read_paper. This replaces any earlier summary and marks the paper complete even if grading is unavailable. Include the paper activityId from next_activity to complete that activity and advance the session. Returns the rubric, completion time and either a judgement or the reason grading was unavailable. Use save_paper_notes for unfinished work.',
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
    'Omit projectId to list project IDs and titles. Supply one to inspect tasks, acceptance criteria, reflection questions, current status and evidence from the latest submission. Use submit_project only after running the local verifier.',
    z.strictObject({ projectId: id.optional() }),
    read,
    (l, { projectId }) => (projectId ? l.project({ id: projectId }) : l.projects()),
  );
  tool(
    'submit_project',
    'Submit project results',
    'Record the learner’s local verifier output including project, version, tests, metrics and generated_at. Each call saves a submission and can update mastery. Failing checks can reopen a completed project. Use the returned status, evidence and reflection questions for feedback. Use read_project to inspect existing results.',
    z.strictObject({
      project: id,
      version: z.int(),
      tests: z
        .array(z.strictObject({ id, passed: z.boolean(), message: z.string().max(2000) }))
        .max(100),
      metrics: z.record(id, z.number()),
      generated_at: z.string().max(64),
    }),
    update,
    (l, body) => l.submitProjectResults({ id: body.project, body }),
  );
}
