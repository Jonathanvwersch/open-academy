import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type {
  CourseCatalogPayload,
  CourseDetailPayload,
  TodayPayload,
} from '@open-academy/engine/api';
import { unknownCourseMessage } from '../../content/messages.js';
import {
  courseStudyHandoff,
  loadCourseNextLesson,
  nextAuthoredLesson,
  planActivityLesson,
  planStudyHandoff,
  recommendedCatalogCourse,
} from './next-lesson-handoff.js';
import type { StudyAccess } from './study-activity.js';

export type ProgressStatus = 'not_started' | 'enrolled' | 'active' | 'paused' | 'completed';
type Suggestion = { id: string; title: string; reason: string };
type CatalogCourse = CourseCatalogPayload['subjects'][number]['courses'][number];
type PresentedCourse = Omit<CatalogCourse, 'status'> & {
  status: ProgressStatus;
  current: boolean;
  suggestedNext?: Suggestion[];
};
type StudyView =
  | 'plan'
  | 'week'
  | 'map'
  | 'progress'
  | 'reviews'
  | 'courses'
  | 'settings'
  | 'skills';
export function courseProgressStatus(course: {
  status: string;
  topicsDone: number;
  topicsTotal: number;
  current?: boolean;
}): ProgressStatus {
  if (
    course.status === 'completed' ||
    (course.topicsTotal > 0 && course.topicsDone >= course.topicsTotal)
  ) {
    return 'completed';
  }
  if (course.status === 'paused') return 'paused';
  if (course.status !== 'active') return 'not_started';
  return course.topicsDone <= 0 ? 'enrolled' : 'active';
}

export function courseProgressState(course: {
  status: string;
  topicsDone: number;
  topicsTotal: number;
  current?: boolean;
}): { status: ProgressStatus; started: boolean; active: boolean } {
  const status = courseProgressStatus(course);
  const started =
    status === 'active' || status === 'completed' || (status === 'paused' && course.topicsDone > 0);
  return { status, active: status === 'active', started };
}

export async function presentCourseReadiness(
  learner: Pick<EngineLearner, 'course' | 'courseCatalog' | 'today'>,
  courseId: string,
): Promise<EngineResult> {
  const loaded = await loadPresentedCourse(learner, courseId.trim().toLowerCase());
  if (!('detail' in loaded)) return loaded.explained;
  return {
    ...loaded.explained,
    body: {
      ...loaded.detail,
      courses: loaded.courses,
      status: loaded.status,
      current: loaded.current,
    },
  };
}

export async function presentCourseProgress(
  learner: Pick<EngineLearner, 'course' | 'courseCatalog' | 'today'>,
  courseId?: string,
): Promise<EngineResult> {
  if (courseId) return presentCourseDetail(learner, courseId.trim().toLowerCase());
  const today = await readToday(learner);
  const catalog = await learner.courseCatalog();
  if (catalog.status >= 400 || !isRecord(catalog.body)) return catalog;
  const currentId = currentCourseId(today);
  const subjects = (catalog.body as unknown as CourseCatalogPayload).subjects.map((subject) => ({
    ...subject,
    courses: subject.courses.map((course) => presentCatalogCourse(course, currentId)),
  }));
  const courses = subjects.flatMap((subject) => subject.courses);
  const recommended = recommendedCatalogCourse(courses);
  const nextLesson = recommended ? await loadCourseNextLesson(learner, recommended.id) : undefined;
  return {
    ...catalog,
    body: {
      subjects,
      suggestedNext: catalogSuggestions(courses),
      nextStep: catalogNextStep(courses),
      ...(nextLesson
        ? courseStudyHandoff(nextLesson, recommended?.current === true, recommended?.startNeeded)
        : {}),
    },
  };
}

export async function presentStudyProgress(
  learner: EngineLearner,
  view: StudyView,
  duePrivateLessons?: StudyAccess['duePrivateLessons'],
): Promise<EngineResult> {
  if (view === 'courses') return presentCourseProgress(learner);
  if (view === 'plan' || view === 'reviews') {
    return presentReviewCount(learner, view, duePrivateLessons);
  }
  const result = await {
    week: () => learner.planWeek(),
    map: () => learner.studyMap(),
    progress: () => learner.progressSummary(),
    settings: () => learner.settings(),
    skills: () => learner.readSkillMap({}),
  }[view]();
  return withNextStep(
    result,
    view === 'progress'
      ? progressNextStep(result)
      : view === 'skills'
        ? skillsNextStep(result)
        : genericNextStep[view],
  );
}

const genericNextStep = {
  week: 'Follow this week and start with the next open lesson.',
  map: 'Use the study map to pick the next open topic.',
  progress: 'Continue the course with the least progress.',
  settings: 'Save any study time changes, then continue the current course.',
  skills: 'Practice the weakest skill on this map.',
} as const;

async function presentReviewCount(
  learner: Pick<EngineLearner, 'today' | 'reviews' | 'dueReviewCount' | 'course'>,
  view: 'plan' | 'reviews',
  loadPrivateLessons?: StudyAccess['duePrivateLessons'],
) {
  const [result, due, privateLessons] = await Promise.all([
    view === 'plan' ? learner.today() : learner.reviews(),
    learner.dueReviewCount().catch(() => undefined),
    loadPrivateLessons ? loadPrivateLessons() : Promise.resolve(undefined),
  ]);
  if (result.status >= 400 || !isRecord(result.body)) return result;
  const count = due ? dueNow(due) : undefined;
  const privateCount = privateLessons?.length ?? 0;
  const privateField = privateLessons ? { privateLessons } : {};
  if (view === 'plan') {
    const dueReviews = (count ?? numberField(result.body, 'dueReviews') ?? 0) + privateCount;
    const body = { ...result.body, dueReviews, ...privateField };
    const plan = body as unknown as TodayPayload;
    const courseId = currentCourseId(plan) ?? plan.studyCourses?.[0]?.id;
    const nextLesson =
      planActivityLesson(plan, courseId) ??
      (courseId ? await loadCourseNextLesson(learner, courseId) : undefined);
    return {
      ...result,
      body: {
        ...body,
        nextStep: planNextStep(plan, privateCount),
        ...(nextLesson ? planStudyHandoff(nextLesson) : {}),
      },
    };
  }
  const dueCount = (count ?? numberField(result.body, 'dueNow') ?? 0) + privateCount;
  return {
    ...result,
    body: {
      ...result.body,
      dueNow: dueCount,
      ...privateField,
      nextStep: reviewsNextStep(dueCount, privateCount),
    },
  };
}

async function presentCourseDetail(
  learner: Pick<EngineLearner, 'course' | 'courseCatalog' | 'today'>,
  courseId: string,
) {
  const loaded = await loadPresentedCourse(learner, courseId);
  if (!('detail' in loaded)) return loaded.explained;
  const { explained, detail, courses, status, current } = loaded;
  const authored = nextAuthoredLesson(detail);
  const lesson = authored
    ? { id: authored.conceptId, title: authored.title, reason: 'This is the next lesson' }
    : undefined;
  const suggestedNext =
    status === 'completed' ? detail.suggestedNext : lesson ? [lesson] : detail.suggestedNext;
  const nextLesson = authored
    ? { conceptId: authored.conceptId, title: authored.title, courseId: detail.course.id }
    : undefined;
  return {
    ...explained,
    body: {
      ...detail,
      courses,
      status,
      current,
      suggestedNext,
      nextStep: courseNextStep(detail.course.title, status, lesson, suggestedNext[0]),
      ...(nextLesson && status !== 'completed'
        ? courseStudyHandoff(nextLesson, current, loaded.startNeeded)
        : {}),
    },
  };
}

type DetailCourse = CourseDetailPayload['courses'][number];
type PresentedDetailCourse = DetailCourse & { status: ProgressStatus; current: boolean };

function presentDetailCourses(
  courses: readonly DetailCourse[],
  courseId: string,
  detailStatus: string,
  catalog: CourseCatalogPayload | undefined,
  currentId: string | undefined,
): PresentedDetailCourse[] {
  const statuses = new Map(
    catalog?.subjects.flatMap((subject) =>
      subject.courses.map((course) => [course.id, course.status] as const),
    ) ?? [],
  );
  return courses.map((course) => {
    const current = course.id === currentId;
    const rawStatus =
      statuses.get(course.id) ??
      (course.id === courseId ? detailStatus : course.started ? 'active' : 'not_started');
    return {
      ...course,
      current,
      ...courseProgressState({
        status: rawStatus,
        topicsDone: course.topicsDone,
        topicsTotal: course.topicsTotal,
        current,
      }),
    };
  });
}

async function loadPresentedCourse(
  learner: Pick<EngineLearner, 'course' | 'courseCatalog' | 'today'>,
  courseId: string,
): Promise<
  | { explained: EngineResult }
  | {
      explained: EngineResult;
      detail: CourseDetailPayload;
      courses: PresentedDetailCourse[];
      status: ProgressStatus;
      current: boolean;
      startNeeded: boolean;
    }
> {
  const [result, today, catalog] = await Promise.all([
    learner.course({ courseId }),
    readToday(learner),
    readCatalog(learner),
  ]);
  const explained = explainUnknownCourse(result);
  if (explained.status >= 400 || !isRecord(explained.body) || !('course' in explained.body)) {
    return { explained };
  }
  const detail = explained.body as unknown as CourseDetailPayload;
  if (!Array.isArray(detail.courses)) return { explained };
  const currentId = currentCourseId(today);
  const current = courseId === currentId;
  const courses = presentDetailCourses(detail.courses, courseId, detail.status, catalog, currentId);
  const status =
    courses.find((course) => course.id === courseId)?.status ??
    courseProgressState({
      status: detail.status,
      topicsDone: 0,
      topicsTotal: 0,
      current,
    }).status;
  const startNeeded =
    catalog?.subjects.some((subject) =>
      subject.courses.some((course) => course.id === courseId && course.startNeeded),
    ) ?? false;
  return { explained, detail, courses, status, current, startNeeded };
}

function presentCatalogCourse(
  course: CatalogCourse,
  currentId: string | undefined,
): PresentedCourse {
  const current = course.id === currentId;
  const status = courseProgressStatus({ ...course, current });
  const presented: PresentedCourse = { ...course, status, current };
  if (status === 'enrolled') {
    presented.suggestedNext = [
      {
        id: course.id,
        title: course.title,
        reason: 'Start this course from the first lesson',
      },
    ];
  }
  return presented;
}

function catalogSuggestions(courses: readonly PresentedCourse[]) {
  const enrolled = courses.filter((course) => course.status === 'enrolled');
  const source = enrolled.length
    ? enrolled
    : courses.filter((course) => course.status === 'not_started');
  return source.slice(0, 2).flatMap((course) => course.suggestedNext ?? [courseSuggestion(course)]);
}

function courseSuggestion(course: PresentedCourse): Suggestion {
  return {
    id: course.id,
    title: course.title,
    reason: course.status === 'enrolled' ? 'Enrolled and not started' : 'A course you can start',
  };
}

function catalogNextStep(courses: readonly PresentedCourse[]) {
  const current = courses.find((course) => course.current);
  if (current?.status === 'enrolled') {
    return `Start ${current.title}. It is enrolled and not started yet.`;
  }
  if (current?.status === 'active') return `Continue ${current.title}.`;
  if (current?.status === 'not_started') return `Start ${current.title}.`;
  const active = courses.find((course) => course.status === 'active');
  if (active) return `Continue ${active.title}.`;
  const enrolled = courses.find((course) => course.status === 'enrolled');
  if (enrolled) return `Start ${enrolled.title}. It is enrolled and not started yet.`;
  const first = courses.find((course) => course.status === 'not_started') ?? courses[0];
  return first
    ? `Pick a course to start. ${first.title} is a good place to begin.`
    : 'Pick a course to start.';
}

function courseNextStep(
  title: string,
  status: ProgressStatus,
  lesson: Suggestion | undefined,
  suggestion: Suggestion | undefined,
) {
  if (status === 'completed') {
    return suggestion
      ? `You finished ${title}. ${suggestion.title} builds on it.`
      : `You finished ${title}.`;
  }
  if (status === 'paused') {
    return lesson ? `Resume ${title} and continue with ${lesson.title}.` : `Resume ${title}.`;
  }
  if (status === 'enrolled' || status === 'not_started') {
    return lesson ? `Start ${title} with ${lesson.title}.` : `Start ${title}.`;
  }
  return lesson ? `Continue ${title}. Next is ${lesson.title}.` : `Continue ${title}.`;
}

function planNextStep(plan: TodayPayload, privateCount = 0) {
  if (plan.activeSessionId) return 'Resume the lesson already in progress.';
  if (plan.dueReviews > 0) {
    const privateReviews = privateCount === 1 ? 'private-lesson review' : 'private-lesson reviews';
    if (privateCount > 0 && privateCount === plan.dueReviews) {
      return `You have ${privateCount} ${privateReviews} due. Open one with open_draft.`;
    }
    const reviews = plan.dueReviews === 1 ? 'review' : 'reviews';
    if (privateCount > 0) {
      return `You have ${plan.dueReviews} ${reviews} due, including ${privateCount} ${privateReviews}. Start today's plan or open a private lesson with open_draft.`;
    }
    return `You have ${plan.dueReviews} ${reviews} due. Start with today's plan.`;
  }
  if (plan.needsCourseChoice || plan.studyCourses.length === 0) {
    return 'Build a private lesson on any topic with save_private_lesson, or pick a course and start its first lesson.';
  }
  const course =
    plan.studyCourses.find((item) => item.title === plan.courseTitle) ?? plan.studyCourses[0];
  const title = plan.courseTitle || course?.title;
  if (course && course.topicsTotal > 0 && course.topicsDone >= course.topicsTotal) {
    return `You finished ${course.title}. Call course_progress to choose what to study next.`;
  }
  if (course && course.topicsDone === 0 && title) {
    return `Start ${title}. It is enrolled and not started yet.`;
  }
  return title
    ? `Continue ${title}. The next work is in ${plan.unitTitle}.`
    : 'Continue the current course.';
}

function reviewsNextStep(dueReviews: number, privateCount = 0) {
  if (!Number.isFinite(dueReviews) || dueReviews <= 0) {
    return 'Nothing is due for review. Continue the current course.';
  }
  const privateReviews = privateCount === 1 ? 'private-lesson review' : 'private-lesson reviews';
  if (privateCount > 0 && privateCount === dueReviews) {
    return `You have ${privateCount} ${privateReviews} due. Open one with open_draft.`;
  }
  const reviews = dueReviews === 1 ? 'review' : 'reviews';
  if (privateCount > 0) {
    return `You have ${dueReviews} ${reviews} due, including ${privateCount} ${privateReviews}. Start with the first one or open a private lesson with open_draft.`;
  }
  return `You have ${dueReviews} ${reviews} due. Start with the first one.`;
}

function currentCourseId(today: TodayPayload | undefined) {
  if (!today?.courseTitle) return;
  return today.studyCourses.find((course) => course.title === today.courseTitle)?.id;
}

async function readToday(learner: Pick<EngineLearner, 'today'>) {
  try {
    const result = await learner.today();
    return result.status < 400 && isRecord(result.body)
      ? (result.body as unknown as TodayPayload)
      : undefined;
  } catch {
    return undefined;
  }
}

export async function readCatalog(learner: Pick<EngineLearner, 'courseCatalog'>) {
  try {
    const result = await learner.courseCatalog();
    return result.status < 400 && isRecord(result.body)
      ? (result.body as unknown as CourseCatalogPayload)
      : undefined;
  } catch {
    return undefined;
  }
}

function explainUnknownCourse(result: EngineResult): EngineResult {
  if (result.status < 400 || !isRecord(result.body) || result.body.error !== 'Course not found') {
    return result;
  }
  return { ...result, body: { ...result.body, error: unknownCourseMessage } };
}

function progressNextStep(result: EngineResult) {
  if (result.status >= 400 || !isRecord(result.body)) return genericNextStep.progress;
  const subjects = result.body.subjects;
  const topicsTotal = numberField(result.body, 'topicsTotal');
  if ((Array.isArray(subjects) && subjects.length === 0) || topicsTotal === 0) {
    return 'No courses are started yet. Ask what the learner wants to study. Build a private lesson on any topic with save_private_lesson, call list_courses, or start a skill diagnostic.';
  }
  if (topicsTotal && numberField(result.body, 'topicsDone') === topicsTotal) {
    return 'You finished all your topics. Call course_progress to choose what to study next.';
  }
  return genericNextStep.progress;
}

function skillsNextStep(result: EngineResult) {
  if (result.status >= 400 || !isRecord(result.body)) return genericNextStep.skills;
  if (
    result.body.kind === 'empty' ||
    (Array.isArray(result.body.skills) &&
      result.body.skills.length === 0 &&
      !result.body.courseId &&
      !result.body.diagnosticId)
  ) {
    return 'No skill map yet. Ask what the learner wants to study. Build a private lesson on any topic with save_private_lesson, call list_courses, or start a skill diagnostic.';
  }
  if (result.body.teachNowSkillId && typeof result.body.guidance === 'string')
    return result.body.guidance;
  if (result.body.kind === 'diagnostic' && result.body.complete !== true) {
    return 'Continue the skill diagnostic. Ask the next question, then save every answer so far. A new sub-skill can start easier, and you can step down after a miss.';
  }
  return genericNextStep.skills;
}

function withNextStep(result: EngineResult, nextStep: string): EngineResult {
  if (result.status >= 400 || !isRecord(result.body)) return result;
  return { ...result, body: { ...result.body, nextStep } };
}

function dueNow(result: EngineResult) {
  return result.status < 400 && isRecord(result.body)
    ? numberField(result.body, 'dueNow')
    : undefined;
}

function numberField(body: object, key: string) {
  const value = (body as Record<string, unknown>)[key];
  return typeof value === 'number' ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}
