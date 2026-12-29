import type { EngineLearner, EngineResult } from '@open-academy/engine';
import { and, eq, exists, or } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import {
  courseDrafts,
  courseEnrollments,
  diagnosticRuns,
  reviewCards,
  studySessions,
  users,
} from '../../db/schema.js';
import { firstStep } from './starter-guidance.js';
import type { ListedStudyDraft, StudyAccess } from './study-activity.js';
import { presentStudyProgress, readCatalog } from './study-progress-view.js';

// A blank course summary can also belong to a returning standalone learner.
// Check for saved rows before loading full drafts, skill maps and the review queue.
export async function hasStudyHistory(db: Database, userId: string) {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, userId),
        or(
          ...[courseDrafts, courseEnrollments, diagnosticRuns, reviewCards, studySessions].map(
            (table) =>
              exists(db.select({ id: table.userId }).from(table).where(eq(table.userId, userId))),
          ),
        ),
      ),
    );
  return Boolean(row);
}

export type UnstartedDraft = {
  id: string;
  title: string;
  kind: 'course' | 'lesson';
  revision: number;
};

export type UnstartedDiagnostic = {
  diagnosticId: string;
  topic: string;
  complete: boolean;
};

export type UnstartedWork = {
  drafts: UnstartedDraft[];
  diagnostic?: UnstartedDiagnostic;
  suggestion?: string;
};

export async function applyUnstartedStudy(
  learner: EngineLearner,
  view: string,
  result: EngineResult,
  access: Pick<
    StudyAccess,
    'hasHistory' | 'listDrafts' | 'interests' | 'reviewItems' | 'duePrivateLessons' | 'timeZone'
  > = {},
): Promise<EngineResult> {
  if (result.status >= 400 || !isRecord(result.body)) return result;
  const summary =
    view === 'progress' && Array.isArray(result.body.subjects) && !result.body.subjects.length;
  const remembered = summary ? await access.interests?.suggestion() : undefined;
  if (summary && !remembered && access.hasHistory && !(await access.hasHistory())) return result;
  if (summary) {
    // The summary omits active sessions and reviews. Use the same queue as today's plan.
    const plan = await presentStudyProgress(learner, 'plan', access);
    if (plan.status >= 400 || !isRecord(plan.body)) return result;
    const { studyCourses, activeSessionId, nextStep, next, arguments: args } = plan.body;
    if (!Array.isArray(studyCourses) || studyCourses.length) return result;
    if (activeSessionId || dueCount(plan.body) > 0) {
      const review = next === 'read_skill_map' || (isRecord(args) && args.reviewNow === true);
      return {
        ...result,
        body: {
          ...result.body,
          nextStep,
          ...(review ? { next, arguments: args } : {}),
        },
      };
    }
  } else if (await hasEnrolledStudy(learner, view, result.body)) return result;
  const work = await loadUnstartedWork(learner, access.listDrafts);
  if (!work) {
    // Reading today's plan retires completed courses from the active study set.
    if (
      (view === 'progress' || view === 'plan') &&
      !result.body.activeSessionId &&
      dueCount(result.body) === 0
    ) {
      const suggestion = view === 'plan' ? await access.interests?.suggestion() : remembered;
      if (suggestion) {
        const body = presentUnstartedBody(view, result.body, { drafts: [], suggestion });
        return { ...result, body };
      }
      if (!(await hasCompletedCourse(learner))) return result;
      const body = {
        ...result.body,
        nextStep: 'You finished a course. Call get_course_progress to choose what to study next.',
      };
      return { ...result, body };
    }
    if (view === 'week') {
      return {
        ...result,
        body: {
          ...result.body,
          units: [],
          nextStep:
            'Search for courses, lessons and decks with list_courses before planning the week.',
        },
      };
    }
    if (view === 'reviews' && result.body.dueNow === 0) {
      return {
        ...result,
        body: {
          ...result.body,
          nextStep:
            'Nothing is due for review. Use list_courses with a topic to find courses, lessons and decks.',
        },
      };
    }
    return result;
  }
  return { ...result, body: presentUnstartedBody(view, result.body, work) };
}

export function unstartedNextStep(work: UnstartedWork): string {
  const diagnostic = work.diagnostic;
  const course = work.drafts.find((draft) => draft.kind === 'course');
  const lesson = work.drafts.find((draft) => draft.kind === 'lesson');
  if (diagnostic && !diagnostic.complete) {
    const step = `Continue the skill diagnostic ${diagnostic.topic} with diagnosticId ${diagnostic.diagnosticId}. Call read_skill_map with that diagnosticId and ask the next question.`;
    return course
      ? `${step} Your unpublished course draft ${course.title} with id ${course.id} is also saved.`
      : step;
  }
  if (course) {
    const step = `Finish the unpublished course draft ${course.title} with id ${course.id}. Call open_draft with that id, then preview or publish when it is ready.`;
    return diagnostic
      ? `${step} Your skill diagnostic ${diagnostic.topic} with diagnosticId ${diagnostic.diagnosticId} is also saved.`
      : step;
  }
  if (diagnostic) {
    return `Practice from the saved skill diagnostic ${diagnostic.topic} with diagnosticId ${diagnostic.diagnosticId}. Call read_skill_map with that diagnosticId.`;
  }
  if (lesson) {
    return `Open the saved private lesson ${lesson.title} with id ${lesson.id} using open_draft.`;
  }
  if (work.suggestion) return work.suggestion;
  return firstStep;
}

async function loadUnstartedWork(
  learner: EngineLearner,
  listDrafts?: StudyAccess['listDrafts'],
): Promise<UnstartedWork | undefined> {
  const [drafts, diagnostic] = await Promise.all([readDrafts(listDrafts), readDiagnostic(learner)]);
  if (drafts.length === 0 && !diagnostic) return;
  return { drafts, ...(diagnostic ? { diagnostic } : {}) };
}

async function readDrafts(listDrafts?: StudyAccess['listDrafts']): Promise<UnstartedDraft[]> {
  if (!listDrafts) return [];
  try {
    const rows = await listDrafts();
    return rows.flatMap((row: ListedStudyDraft): UnstartedDraft[] => {
      if (
        row.kind === 'course' &&
        (row.publishedVersion == null || row.revision > row.publishedVersion)
      ) {
        return [{ id: row.id, title: row.title, kind: 'course', revision: row.revision }];
      }
      if (row.kind === 'lesson') {
        return [{ id: row.id, title: row.title, kind: 'lesson', revision: row.revision }];
      }
      return [];
    });
  } catch {
    return [];
  }
}

async function readDiagnostic(learner: EngineLearner): Promise<UnstartedDiagnostic | undefined> {
  try {
    const result = await learner.readSkillMap({});
    if (result.status >= 400 || !isRecord(result.body) || result.body.kind !== 'diagnostic') {
      return;
    }
    const diagnosticId = stringField(result.body, 'diagnosticId');
    const topic = stringField(result.body, 'topic');
    if (!diagnosticId || !topic) return;
    return { diagnosticId, topic, complete: result.body.complete === true };
  } catch {
    return;
  }
}

async function hasCompletedCourse(learner: EngineLearner) {
  const catalog = await readCatalog(learner);
  return catalog?.subjects.some((subject) =>
    subject.courses.some((course) => course.status === 'completed'),
  );
}

async function hasEnrolledStudy(
  learner: EngineLearner,
  view: string,
  body: Record<string, unknown>,
): Promise<boolean> {
  if (Array.isArray(body.studyCourses)) return body.studyCourses.length > 0;
  if (view === 'progress' && Array.isArray(body.subjects) && body.subjects.length > 0) return true;
  if (view === 'skills' && typeof body.courseId === 'string' && body.courseId) return true;
  if (view === 'courses' && catalogHasEnrollment(body)) return true;
  try {
    const today = await learner.today();
    if (today.status >= 400 || !isRecord(today.body) || !Array.isArray(today.body.studyCourses)) {
      return true;
    }
    return today.body.studyCourses.length > 0;
  } catch {
    return true;
  }
}

function catalogHasEnrollment(body: Record<string, unknown>) {
  if (!Array.isArray(body.subjects)) return false;
  return body.subjects.some((subject) => {
    if (!isRecord(subject) || !Array.isArray(subject.courses)) return false;
    return subject.courses.some(
      (course) =>
        isRecord(course) &&
        (course.status === 'enrolled' ||
          course.status === 'active' ||
          course.status === 'paused' ||
          course.status === 'completed'),
    );
  });
}

function presentUnstartedBody(
  view: string,
  body: Record<string, unknown>,
  work: UnstartedWork,
): Record<string, unknown> {
  const due = dueCount(body);
  const presented: Record<string, unknown> = {
    ...body,
    drafts: work.drafts,
    ...(work.diagnostic ? { diagnostic: work.diagnostic } : {}),
  };
  const keepReview =
    (view === 'reviews' && due > 0) ||
    (view === 'plan' &&
      due > 0 &&
      body.next === 'get_next_activity' &&
      isRecord(body.arguments) &&
      body.arguments.reviewNow === true) ||
    (isRecord(body.skillReviews) && dueCount(body.skillReviews) > 0);
  if (!keepReview) {
    const step = unstartedNextStep(work);
    presented.nextStep =
      due > 0 ? `You have ${due} ${due === 1 ? 'review' : 'reviews'} due. ${step}` : step;
    Object.assign(presented, unstartedHandoff(work));
  }
  if (view === 'plan') {
    presented.courseTitle = '';
    presented.unitTitle = '';
    presented.objective = work.diagnostic?.topic ?? work.drafts[0]?.title ?? '';
    if (isRecord(presented.plan)) presented.plan = { ...presented.plan, activities: [] };
    delete presented.nextLesson;
    if (work.suggestion) {
      delete presented.next;
      delete presented.arguments;
    }
  }
  if (view === 'week') presented.units = [];
  if (view === 'courses') {
    presented.suggestedNext = unstartedSuggestions(work);
    delete presented.nextLesson;
    delete presented.followWith;
  }
  return presented;
}

function unstartedHandoff(work: UnstartedWork) {
  const diagnostic = work.diagnostic;
  const course = work.drafts.find((draft) => draft.kind === 'course');
  const lesson = work.drafts.find((draft) => draft.kind === 'lesson');
  if (diagnostic && !diagnostic.complete) {
    return { next: 'read_skill_map', arguments: { diagnosticId: diagnostic.diagnosticId } };
  }
  if (course) return { next: 'open_draft', arguments: { id: course.id } };
  if (diagnostic) {
    return { next: 'read_skill_map', arguments: { diagnosticId: diagnostic.diagnosticId } };
  }
  if (lesson) return { next: 'open_draft', arguments: { id: lesson.id } };
  return {};
}

function unstartedSuggestions(work: UnstartedWork) {
  const diagnostic = work.diagnostic;
  const course = work.drafts.find((draft) => draft.kind === 'course');
  if (diagnostic && !diagnostic.complete) {
    return [
      {
        id: diagnostic.diagnosticId,
        title: diagnostic.topic,
        reason: 'Continue this skill diagnostic',
      },
    ];
  }
  if (course) {
    return [{ id: course.id, title: course.title, reason: 'Finish this unpublished course draft' }];
  }
  if (diagnostic) {
    return [
      {
        id: diagnostic.diagnosticId,
        title: diagnostic.topic,
        reason: 'Use this saved skill diagnostic',
      },
    ];
  }
  return [];
}

function dueCount(body: Record<string, unknown>) {
  const dueReviews = numberField(body, 'dueReviews');
  const dueNow = numberField(body, 'dueNow');
  return dueReviews ?? dueNow ?? 0;
}

function stringField(body: Record<string, unknown>, key: string) {
  const value = body[key];
  return typeof value === 'string' && value ? value : undefined;
}

function numberField(body: Record<string, unknown>, key: string) {
  const value = body[key];
  return typeof value === 'number' ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}
