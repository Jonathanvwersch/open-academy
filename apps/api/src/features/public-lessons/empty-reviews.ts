import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type { CourseCatalogPayload, TodayPayload } from '@open-academy/engine/api';
import {
  courseStudyHandoff,
  loadCourseNextLesson,
  type NextLesson,
  planActivityLesson,
  recommendedCatalogCourse,
} from './next-lesson-handoff.js';
import type { OpenPrivateLesson, StudyAccess } from './study-activity.js';
import { readCatalog } from './study-progress-view.js';

type CatalogCourse = CourseCatalogPayload['subjects'][number]['courses'][number];

export async function applyEmptyReviewsGuidance(
  learner: EngineLearner,
  result: EngineResult,
  loadOpenPrivateLessons?: StudyAccess['openPrivateLessons'],
): Promise<EngineResult> {
  if (result.status >= 400 || !isRecord(result.body)) return result;
  const dueNow = numberField(result.body, 'dueNow') ?? 0;
  if (dueNow > 0) return result;
  const [today, catalog, privateLessons] = await Promise.all([
    readToday(learner),
    readCatalog(learner),
    readOpenPrivateLessons(loadOpenPrivateLessons),
  ]);
  const courses = catalog?.subjects.flatMap((subject) => subject.courses) ?? [];
  const enrolled = enrolledCourses(courses, today);
  const nextPrivate = nextOpenPrivateLesson(privateLessons);
  const nextCourse = await loadNextCourseLesson(learner, today, enrolled);
  if (today?.activeSessionId) {
    return withGuidance(result, {
      nextStep: activeSessionStep(nextPrivate, nextCourse?.lesson),
      next: 'next_activity',
      arguments: {},
      ...(nextCourse ? { nextLesson: nextCourse.lesson } : {}),
      ...(nextPrivate ? { waitingPrivateLesson: privateLessonRef(nextPrivate) } : {}),
    });
  }
  if (nextPrivate) {
    return withGuidance(result, {
      nextStep: privateLessonStep(nextPrivate, nextCourse?.lesson, nextCourse?.courseTitle),
      next: 'open_draft',
      arguments: { id: nextPrivate.id },
      nextLesson: privateLessonRef(nextPrivate),
      ...(nextCourse
        ? {
            followWith: nextCourse.handoff.next,
            waitingLesson: nextCourse.lesson,
          }
        : {}),
    });
  }
  if (nextCourse) {
    return withGuidance(result, {
      ...nextCourse.handoff,
      nextStep: courseLessonStep(nextCourse),
    });
  }
  if (enrolled.length > 0 && enrolled.every(courseComplete)) {
    return withGuidance(result, {
      nextStep:
        'Nothing is due for review. Call next_activity for early practice on completed lessons, or start a new course or topic.',
      next: 'next_activity',
      arguments: {},
    });
  }
  return result;
}

function enrolledCourses(courses: readonly CatalogCourse[], today: TodayPayload | undefined) {
  const studyIds = new Set(today?.studyCourses.map((course) => course.id) ?? []);
  return courses.filter(
    (course) =>
      studyIds.has(course.id) ||
      course.status === 'active' ||
      course.status === 'paused' ||
      course.status === 'completed',
  );
}

function courseComplete(course: CatalogCourse) {
  return (
    course.status === 'completed' ||
    (course.topicsTotal > 0 && course.topicsDone >= course.topicsTotal)
  );
}

async function loadNextCourseLesson(
  learner: Pick<EngineLearner, 'course'>,
  today: TodayPayload | undefined,
  enrolled: readonly CatalogCourse[],
) {
  const incomplete = enrolled.filter((course) => !courseComplete(course));
  if (incomplete.length === 0) return;
  const currentId = currentCourseId(today);
  const recommended =
    incomplete.find((course) => course.id === currentId) ??
    recommendedCatalogCourse(
      incomplete.map((course) => ({
        ...course,
        current: course.id === currentId,
      })),
    ) ??
    incomplete[0];
  if (!recommended) return;
  const lesson =
    (today && recommended.id === currentId
      ? planActivityLesson(today, recommended.id)
      : undefined) ?? (await loadCourseNextLesson(learner, recommended.id));
  if (!lesson) return;
  const current = recommended.id === currentId;
  return {
    lesson,
    courseTitle: recommended.title,
    startNeeded: recommended.startNeeded,
    current,
    handoff: current
      ? { nextLesson: lesson, next: 'next_activity', arguments: {} }
      : courseStudyHandoff(lesson, current, recommended.startNeeded),
  };
}

function nextOpenPrivateLesson(lessons: readonly OpenPrivateLesson[]) {
  return [...lessons].sort((left, right) => {
    const leftSeries = left.seriesId ?? '';
    const rightSeries = right.seriesId ?? '';
    if (leftSeries && rightSeries) {
      return (
        leftSeries.localeCompare(rightSeries) ||
        (left.position ?? 0) - (right.position ?? 0) ||
        left.title.localeCompare(right.title)
      );
    }
    if (leftSeries) return -1;
    if (rightSeries) return 1;
    return left.title.localeCompare(right.title);
  })[0];
}

function privateLessonRef(lesson: OpenPrivateLesson) {
  return {
    id: lesson.id,
    title: lesson.title,
    ...(lesson.seriesId ? { seriesId: lesson.seriesId } : {}),
    ...(lesson.position ? { position: lesson.position } : {}),
  };
}

function privateLessonStep(
  lesson: OpenPrivateLesson,
  courseLesson: NextLesson | undefined,
  courseTitle: string | undefined,
) {
  const series = lesson.seriesTitle ? ` in ${lesson.seriesTitle}` : '';
  const start = `Nothing is due for review. Next is ${lesson.title}${series} with id ${lesson.id}. Call open_draft to start that lesson.`;
  if (!courseLesson || !courseTitle) return start;
  return `${start} You can also call next_activity for ${courseLesson.title} in ${courseTitle}.`;
}

function courseLessonStep(next: {
  lesson: NextLesson;
  courseTitle: string;
  startNeeded: boolean;
  current: boolean;
}) {
  const lead = `Nothing is due for review. Next is ${next.lesson.title} in ${next.courseTitle}.`;
  if (next.startNeeded) {
    return `${lead} Call start_course with courseId ${next.lesson.courseId}, then next_activity.`;
  }
  if (!next.current) {
    return `${lead} Call choose_active_course with courseId ${next.lesson.courseId}, then next_activity.`;
  }
  return `${lead} Call next_activity to continue.`;
}

function activeSessionStep(
  privateLesson: OpenPrivateLesson | undefined,
  courseLesson?: NextLesson,
) {
  const resume = courseLesson
    ? `Nothing is due for review. A lesson is already in progress. Call next_activity to continue ${courseLesson.title}.`
    : 'Nothing is due for review. A lesson is already in progress. Call next_activity to continue.';
  if (!privateLesson) return resume;
  return `${resume} ${privateLesson.title} is also waiting. Call open_draft with id ${privateLesson.id}.`;
}

function withGuidance(result: EngineResult, extra: Record<string, unknown>): EngineResult {
  return { ...result, body: { ...(result.body as Record<string, unknown>), ...extra } };
}

async function readOpenPrivateLessons(load?: StudyAccess['openPrivateLessons']) {
  if (!load) return [];
  try {
    return await load();
  } catch {
    return [];
  }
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

function currentCourseId(today: TodayPayload | undefined) {
  if (!today?.courseTitle) return;
  return today.studyCourses.find((course) => course.title === today.courseTitle)?.id;
}

function numberField(body: object, key: string) {
  const value = (body as Record<string, unknown>)[key];
  return typeof value === 'number' ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}
