import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineResult } from '@open-academy/engine';
import { studyDays } from '@open-academy/engine/api';
import { z } from 'zod';
import { reviewChecklist, reviewDraft } from '../authoring-review.js';
import { idempotentUpdate, idempotentWrite, read, update, write } from '../mcp-tool-annotations.js';
import { registerCourseworkTools } from './coursework-tools.js';
import { currentLesson } from './current-lesson.js';
import { registerDeckTools } from './deck-tools.js';
import { filters, starterCard } from './decks.js';
import { applyEmptyReviewsGuidance } from './empty-reviews.js';
import { chooseActiveCourse, courseSelectionResult } from './next-lesson-handoff.js';
import { answerPlacementTurn, presentPlacement } from './placement-turn.js';
import { registerQuizTools } from './quiz-tools.js';
import { lessonSelector as id } from './read-public-lesson.js';
import { nextActivity } from './resume-study.js';
import { isReviewItem, saveReviewItems } from './review-items.js';
import { reviewStatus } from './session-question-turn.js';
import { presentSkillMapResult } from './skill-map-mcp.js';
import type { StudyAccess } from './study-activity.js';
import { answer, lessonProblem, submit, target, updateLessonAnswer } from './study-answers.js';
import {
  presentCourseProgress,
  presentCourseReadiness,
  presentStudyProgress,
} from './study-progress-view.js';
import { studyTool } from './study-tool-registry.js';
import type { TopicSearch } from './topic-search.js';
import { explainGuidance } from './tutoring.js';
import { applyUnstartedStudy } from './unstarted-study.js';

const rowId = z.uuid();
const lessonMode = z
  .enum(['teach', 'check'])
  .optional()
  .describe(
    'Defaults to teach. Use check only after teaching or an explicit request to skip ahead.',
  );
const sessionId = rowId.describe('Exact sessionId from get_next_activity or study_topic.');
const activityId = rowId.describe('Current activityId from get_next_activity.');
const courseId = id.describe('Exact courseId from list_courses or get_course_progress.');
const lesson = { conceptId: id.describe('Exact conceptId from the lesson turn.'), activityId };
const activity = { sessionId, activityId };
function withAdvanceNext(result: EngineResult): EngineResult {
  if (result.status >= 400 || !result.body || typeof result.body !== 'object') return result;
  if ('next' in result.body) return result;
  return { ...result, body: { ...result.body, next: 'get_next_activity' } };
}
export function registerStudyTools(server: McpServer, access: StudyAccess, search: TopicSearch) {
  const tool = studyTool(server, access);
  registerQuizTools(tool);
  registerDeckTools(tool, access, search);
  tool(
    'save_review_items',
    'Save review items',
    `Use when saving phrases, vocabulary, formulas or facts for spaced review. Returns the number saved and first due date. Deck cards are due immediately and standalone cards tomorrow. Do not use when saving tutoring notes. ${reviewDraft} ${reviewChecklist}`,
    saveReviewItems,
    write,
    async (_, args) =>
      access.reviewItems?.save(args) ?? {
        status: 409,
        body: { error: 'Review storage is unavailable.' },
      },
  );
  tool(
    'choose_active_course',
    'Choose the active course',
    'Use when switching the preferred course. Returns the selection and next action. This can also refresh enrollment and completion status. Follow the returned next action when ready to study. Do not use when enrolling for the first time. Use start_course to enroll from the beginning or set_course_enrollment to pause or resume.',
    z.strictObject({ courseId }),
    idempotentUpdate,
    async (learner, body) => {
      const resolved = (await access.resolveCourse?.(body.courseId)) ?? body;
      return 'status' in resolved ? resolved : chooseActiveCourse(learner, resolved);
    },
  );
  tool(
    'replan_session',
    'Adjust a session',
    'Use when the learner has more or less time today. Pass the sessionId from get_next_activity and remainingBudgetMinutes from 0 to 600. Replaces planned activities. Returns the updated list with new IDs. Completed and in-progress work stays intact. Standalone topics, quiz follow-ups and explicitly requested review sessions keep their plans. Do not use when changing recurring hours. Use update_study_settings.',
    z.strictObject({
      sessionId,
      remainingBudgetMinutes: z
        .int()
        .min(0)
        .max(600)
        .describe('Minutes left today, including zero to remove remaining planned work.'),
    }),
    update,
    (l, { sessionId, remainingBudgetMinutes }) =>
      l.replanSession({ sessionId, body: { remainingBudgetMinutes } }),
  );
  tool(
    'get_course_progress',
    'View progress by course',
    'Use when checking course completion or prerequisites. Returns completed and total topics across courses, including paused and unstarted courses. Supply a courseId for units, topic progress, skill levels and the recommended next lesson. Check course.entrySkills for prerequisites and each demonstrated flag for learner evidence. See buildsOn for prior courses and foundations for topic progress. IDs ignore case and surrounding spaces. An enrollment with no work started appears as enrolled. This can initialize enrollments, mark courses complete or reopen them as progress changes. Do not use when checking today’s plan. Use get_study_progress.',
    z.strictObject({
      courseId: id
        .optional()
        .describe(
          'ID from list_courses. Ignores case and surrounding spaces. Omit for all courses.',
        ),
    }),
    idempotentUpdate,
    async (l, { courseId }) => {
      const result = await presentCourseProgress(l, courseId);
      return courseId ? result : applyUnstartedStudy(l, 'courses', result, access);
    },
  );
  tool(
    'update_study_settings',
    'Update study settings',
    'Use reviewsEnabled false to stop reviews or true to resume. Use when saving recurring study minutes for one or more weekdays, a quizTimeMultiplier from 1 to 5 for future timed quizzes, or both. Returns the updated settings. Other days and running quiz deadlines stay unchanged. Do not use when adjusting only today’s work. Use replan_session.',
    z
      .strictObject({
        reviewsEnabled: z
          .boolean()
          .optional()
          .describe('Set false to pause all reviews until resumed.'),
        dailyMinutes: z
          .partialRecord(z.enum(studyDays), z.int().min(5).max(600))
          .refine((days) => Object.keys(days).length > 0)
          .optional()
          .describe('Weekday minutes to change. Omitted days keep their settings.'),
        quizTimeMultiplier: z
          .number()
          .min(1)
          .max(5)
          .optional()
          .describe('Multiplier for future timed quizzes only. Omit to keep the current value.'),
      })
      .refine((settings) => Object.keys(settings).length > 0),
    idempotentUpdate,
    (l, body) => l.saveSettings({ body }),
  );
  tool(
    'set_course_enrollment',
    'Pause or resume a course',
    'Use when pausing or resuming an existing enrollment using the courseId from get_course_progress. Set status to paused to leave the course out of the study plan or active to include it again. This clears any enrollment completion date but keeps topic progress. Returns the course ID and new status. Do not use when adding a course. Use start_course for a new enrollment or choose_active_course to switch courses.',
    z.strictObject({
      courseId,
      status: z
        .enum(['active', 'paused'])
        .describe('Use paused to exclude from planning or active to resume.'),
    }),
    idempotentUpdate,
    (l, { courseId, status }) => l.setEnrollment({ courseId, body: { status } }),
  );
  tool(
    'set_study_focus',
    'Change study focus',
    'Use when narrowing future study to one subjectId, or pass null to include all enrolled subjects. This also replaces planned activities in the active session and updates future plans. Returns the saved focusSubjectId. Do not use when adjusting minutes. Use replan_session for a one-time change to the minutes left.',
    z.strictObject({
      subjectId: z
        .string()
        .min(1)
        .max(256)
        .nullable()
        .describe('Subject ID from get_study_progress or null for all subjects.'),
    }),
    update,
    (l, body) => l.setFocus({ body }),
  );
  tool(
    'course_readiness',
    'Check course prerequisites',
    'Check a courseId against the learner’s existing evidence before choosing where to start. Returns the syllabus, entry skills and progress without starting a placement test. An enrollment with no work started appears as enrolled. This can initialize enrollments, complete courses or reopen them. Prefer get_course_progress with courseId for the same evidence and a recommended next step.',
    z.strictObject({ courseId }),
    idempotentUpdate,
    (l, { courseId }) => presentCourseReadiness(l, courseId),
  );
  tool(
    'study_topic',
    'Practise one published topic',
    'Use when starting or reopening standalone practice on one published topic without enrolling. Returns the session, activity stage and next action. Pass the lessonId from list_lessons as topicId and keep the returned sessionId for get_current_lesson and get_next_activity. This can repair stale questions and complete a previously passed activity. Teach first and set lessonMode to check only when the learner is ready. Do not use when reading only or resuming planned work. Use read_lesson for text alone or get_next_activity to follow the study plan.',
    z.strictObject({
      topicId: id.describe(
        'Published lessonId from list_lessons. Copy exactly. Private IDs require open_draft.',
      ),
      returnCourse: id
        .optional()
        .describe('Optional course ID to return to after standalone study.'),
      lessonMode,
    }),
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
    'get_study_progress',
    'View study progress',
    'Use when a returning learner starts a study chat, asks what is due or wants to pick up where they left off. Returns the selected view and next step. The default view summarizes progress. Use plan for today’s next step or reviews for due work. Both include due private lessons to open with open_draft. Other views cover the week, map and settings. Some views can initialize enrollments, complete courses or reopen them. An enrollment with no work started appears as enrolled. Do not use when inspecting one course or skill map. Prefer get_course_progress over the courses view and read_skill_map over the skills view. With no enrollment, look for saved private lessons or drafts.',
    z.strictObject({
      view: z
        .enum(['plan', 'week', 'map', 'progress', 'reviews', 'courses', 'settings', 'skills'])
        .default('progress')
        .describe('Defaults to progress. Choose plan for today or reviews for due work.'),
    }),
    idempotentUpdate,
    async (l, { view }) => {
      const result = await presentStudyProgress(l, view, access);
      const presented = view === 'skills' ? presentSkillMapResult(result) : result;
      const unstarted = await applyUnstartedStudy(l, view, presented, access);
      return view === 'reviews'
        ? applyEmptyReviewsGuidance(l, unstarted, access.openPrivateLessons)
        : unstarted;
    },
  );
  tool(
    'get_current_lesson',
    'Read the current lesson',
    'Use when teaching from an existing session without starting one or submitting an answer. Returns a walkthrough, quiz handoff, ended session or no current lesson. Omit section for the goal, saved steps and roadmap, then use one-based step and section numbers for the text. Loading saved work can replace or remove stale lesson questions and quiz items. Do not use when opening a new turn or looking up static text. Use read_lesson for text by ID or get_next_activity to open the current turn.',
    z.strictObject({
      sessionId: rowId
        .optional()
        .describe(
          'Session ID from get_next_activity or study_topic. Omit to use the active session.',
        ),
      step: z
        .int()
        .positive()
        .optional()
        .describe('One-based roadmap step. Defaults to the current step or last available step.'),
      section: z
        .int()
        .positive()
        .optional()
        .describe('One-based section in the selected step. Omit for the roadmap.'),
    }),
    idempotentUpdate,
    currentLesson,
  );
  tool(
    'get_next_activity',
    'Continue studying',
    `Use when starting planned study or resuming a session. Returns the current stage, question or next action. Share resumeMessage when present. Do not use when opening a standalone topic or private lesson. Use study_topic or open_draft. This can open a lesson, replace stale questions or close a passed activity. Use reviewNow for due reviews. During a pause, wait for an explicit request. Teach with get_current_lesson first. Set lessonMode to check only when the learner is ready or asks to skip ahead. Follow the returned stage and next action. Use advance_activity for a finished stage and submit_answer for a response. ${explainGuidance}`,
    z.strictObject({
      sessionId: rowId
        .optional()
        .describe(
          'Session ID from get_next_activity or study_topic. Omit to use the active session.',
        ),
      ...filters,
      lessonMode,
      reviewNow: z
        .literal(true)
        .optional()
        .describe('Start a due review. During a pause, ask first.'),
      reviewTopicId: id
        .optional()
        .describe('With reviewNow, open this due topic from the review handoff.'),
    }),
    update,
    async (l, { sessionId, lessonMode, reviewNow, reviewTopicId, ...filter }) => {
      if (reviewTopicId && !reviewNow)
        return { status: 400, body: { error: 'Set reviewNow to review a specific topic.' } };
      return nextActivity(
        { ...access, learner: () => l },
        sessionId,
        lessonMode,
        reviewNow,
        reviewTopicId,
        filter.deckId || filter.level || filter.situation ? filter : undefined,
      );
    },
  );
  tool(
    'get_review_status',
    'Check a saved review',
    'Use when refreshing a review card. Returns the current question or review status. Do not use when starting a session.',
    z.strictObject(activity),
    read,
    async (l, args) => (await access.reviewItems?.status(args)) ?? reviewStatus(l, args),
  );
  tool(
    'submit_answer',
    'Submit an answer',
    `Use when recording the learner’s own answer with the exact current target. Returns feedback or the updated turn. Do not use when answering a private lesson. Use answer_private_lesson. Grading can change mastery, progress and reviews. Submit clear answers immediately unless the learner asks to hold. ${explainGuidance} For forgotten review answers, give one small non-spoiling nudge if untried, then use dontRemember without answer if still stuck. Timed quiz and placement answers are final. Send timed answers before the server deadline. Only for placement, set answer.dontKnow to true if the learner explicitly says they do not know. Lesson quiz answers stay editable until finish_quiz. Use a savedAnswers target to revise one on request. Call hold_lesson_answer for a held lesson check and set confirmed only with explicit approval to submit. Record decisive help with explain_lesson_problem. For chat questions, preview only when upNext.canPresentWhileSaving is true. Verify its target against the result before submitting. Follow the next action at a boundary or conflict.`,
    z.strictObject({
      target: target
        .or(starterCard)
        .describe('Copy the exact target from the question or savedAnswers. Never construct IDs.'),
      answer: answer.optional(),
      dontRemember: z
        .boolean()
        .optional()
        .describe('Only for a review lapse. Omit answer to reveal the solution and record a miss.'),
      confirmed: z
        .literal(true)
        .optional()
        .describe('Only after explicit approval to act on a held lesson check.'),
    }),
    update,
    (l, a) =>
      a.target.kind === 'starter_card' ||
      (access.reviewItems && a.target.kind === 'exercise' && isReviewItem(a.target.exerciseId))
        ? (access.reviewItems?.submit(a.target, a.answer, a.dontRemember) ??
          Promise.resolve({ status: 404, body: { error: 'Deck unavailable.' } }))
        : submit(l, a.target, a.answer, a.confirmed, a.dontRemember),
  );
  tool(
    'advance_activity',
    'Continue an activity',
    'Use when committing the action returned for a finished stage. Returns activity progress or completion and the next action. Do not use when answering a question. Use submit_answer. Use continue for a lesson transition, after_final for a saved final answer, read to mark a reading viewed or complete to close an ungraded activity. Follow the returned next action. Use get_next_activity to resume.',
    z.strictObject({
      ...activity,
      action: z
        .enum(['continue', 'after_final', 'read', 'complete'])
        .describe('Copy the transition action from the completed stage.'),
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
    'Use when requesting extra practice for a passed point. Returns the updated lesson run. Switching points can discard a pending practice question. After a failed lesson quiz, use warmup and have the learner answer three practice questions per missed point before retrying. Do not use when resuming a pending question. Use get_next_activity.',
    z.strictObject({
      ...lesson,
      pointId: id.describe('Passed point ID from the lesson run or missed step.'),
      warmup: z
        .boolean()
        .optional()
        .describe(
          'Set true for required practice after a failed quiz. Omit for ordinary practice.',
        ),
    }),
    update,
    (l, { conceptId, ...body }) => l.practiceLessonPoint({ conceptId, body }),
  );
  tool(
    'hold_lesson_answer',
    'Hold a lesson answer',
    'Use when the learner asks to wait or discuss their reasoning without grading. Pass the problem identifiers from the lesson target. Returns submissionHeld without saving an answer. Do not use when recording help. Use explain_lesson_problem. Wait for explicit approval before using submit_answer or explain_lesson_problem with confirmed set to true.',
    lessonProblem,
    idempotentWrite,
    (l, key) => updateLessonAnswer(l, key, { answer: null, mcpSubmission: 'hold' }),
  );
  tool(
    'explain_lesson_problem',
    'Record help on this lesson question',
    'Use when giving decisive help on a pending lesson check or recording help already given. Returns assisted status, zero credit and an optional solution. This closes the question with no independent credit and allows a fresh check. Set showSolution to false if you already supplied the reasoning. For a held question set confirmed only after explicit approval to record help. Do not use when helping with practice or review exercises. Use get_practice_hint.',
    lessonProblem.extend({
      showSolution: z
        .boolean()
        .default(true)
        .describe('Defaults to true. Use false if the reasoning was already supplied.'),
      confirmed: z
        .literal(true)
        .optional()
        .describe('Only after explicit approval to act on a held lesson check.'),
    }),
    update,
    async (l, { showSolution, confirmed, ...key }) => {
      const result = await updateLessonAnswer(l, key, {
        answer: null,
        revealSolution: true,
        mcpSubmission: confirmed ? 'confirmed' : 'submit',
      });
      if (result.status >= 400 || showSolution) return result;
      return { ...result, body: { assisted: true, credit: 0, next: 'get_next_activity' } };
    },
  );
  tool(
    'get_practice_hint',
    'Get a practice hint',
    'Use when a learner requests help with practice or review. Returns the hint level, available text or fallback guidance and solution status. For review, set stuck to true only after the learner confirms they are stuck. Saved flashcards return clues without recording help or revealing answers. Other hints are recorded and can reduce credit. If no hint is available, follow the guidance to record a short fallbackHint or stop at the limit. Set revealSolution only on request. It reveals the answer and records that help. Do not use when helping with lesson checks. Use explain_lesson_problem.',
    z.strictObject({
      exerciseId: id.describe('Exercise ID from the current practice or review target.'),
      activityId,
      mode: z.enum(['practice', 'review']).describe('Match the current exercise mode.'),
      stuck: z
        .boolean()
        .describe('For review use true only after the learner confirms being stuck.'),
      revealSolution: z.boolean().optional().describe('Only true on request. Omit for a hint.'),
      fallbackHint: z
        .string()
        .trim()
        .min(1)
        .max(1000)
        .optional()
        .describe('Supply one short hint only when the previous result requests it.'),
    }),
    write,
    async (l, a) => {
      if (access.reviewItems && a.mode === 'review' && isReviewItem(a.exerciseId))
        return access.reviewItems.hint(a);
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
    'start_quiz_followups',
    'Study missed quiz topics',
    'Use when the learner requests practice after a graded timed quiz. Use its quizId to open a separate review session for missed or slow answers. Returns a sessionId for get_next_activity. Do not use when discussing solutions. Use review_quiz to discuss the original solutions or start_quiz for a new assessment.',
    z.strictObject({ quizId: rowId.describe('Graded timed quiz ID from finish_quiz.') }),
    write,
    (l, a) => l.timedQuizFollowUps(a),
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
    'Use when the learner is done for now. Pass sessionId for a course or standalone lesson. Omit it for chat topics, private lessons or decks. Returns a review summary and closes the supplied session. Completed work is preserved. The closed session cannot resume. Use get_next_activity without that ID for later study. Do not use when grading a timed quiz. Use finish_quiz.',
    z.strictObject({ sessionId: sessionId.optional() }),
    idempotentUpdate,
    async (l, { sessionId }) =>
      sessionId ? l.endSession({ sessionId }) : { status: 200, body: { status: 'ended' } },
  );
  tool(
    'start_course',
    'Start a course',
    'Use when enrolling or reactivating a catalog course from the beginning. Selects the course for study and closes the previous session. Returns the course selection, method and next step. This abandons any active placement check for that course and preserves earned topic progress. Confirm the learner wants to abandon placement before switching. Follow the returned next step. Do not use when assessing prior knowledge. Use start_placement for placement or set_course_enrollment to resume a paused course.',
    z.strictObject({ courseId }),
    update,
    async (l, { courseId }) =>
      courseSelectionResult(
        l,
        courseId,
        await l.startCourse({ courseId, makeActive: true, body: { method: 'beginning' } }),
        'Call get_next_activity now to begin the first lesson.',
      ),
  );
  tool(
    'start_placement',
    'Start a placement check',
    'Use when starting or resuming a course placement test. Returns a placement ID. Use a courseId from list_courses. Prior diagnostic evidence can skip topics or finish placement immediately. Completion enrolls the learner and can update mastery and reviews. Pass the returned id as placementId to get_placement_question. Do not use when inspecting prerequisites without testing. Use get_course_progress with courseId.',
    z.strictObject({ courseId }),
    update,
    (l, a) => l.startPlacement({ body: a }),
  );
  tool(
    'get_placement_question',
    'Get a placement question',
    'Use when continuing an existing placement test. Returns the next question and target or the completed placement results. Loading results may initialize course enrollments. Do not use when recording an answer. Use submit_answer with the target. Set answer.dontKnow to true only if the learner explicitly says they do not know. Show the final skill map.',
    z.strictObject({ placementId: rowId.describe('Placement id from start_placement.') }),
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
    'Only when the learner explicitly says they do not know, pass placementId and exerciseId from the current placement target. This permanently records an unknown answer and advances the test. Present the returned question or call get_placement_question for final results. Prefer submit_answer with answer.dontKnow set to true for an explicit unknown.',
    z.strictObject({
      placementId: rowId.describe('Placement id from start_placement.'),
      exerciseId: id,
    }),
    update,
    (l, { placementId, exerciseId }) =>
      answerPlacementTurn(l, placementId, { exerciseId, dontKnow: true }),
  );
  registerCourseworkTools(tool, access);
}
