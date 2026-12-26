import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type { CourseCatalogPayload, TodayPayload } from '@open-academy/engine/api';
import {
  courseStudyHandoff,
  loadCourseNextLesson,
  type NextLesson,
  type NextLessonHandoff,
  recommendedCatalogCourse,
} from './next-lesson-handoff.js';
import type { OpenPrivateLesson, StudyAccess } from './study-activity.js';
import { currentCourseId, readCatalog } from './study-progress-view.js';

type CatalogCourse = CourseCatalogPayload['subjects'][number]['courses'][number];
type CourseHandoff = NextLessonHandoff & {
  followWithArguments?: Record<string, unknown>;
};
type CourseGuidance = {
  lesson: NextLesson;
  courseId: string;
  courseTitle: string;
  startNeeded: boolean;
  current: boolean;
  paused: boolean;
  handoff: CourseHandoff;
};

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
      nextStep: activeSessionStep(today.activeSessionId, nextPrivate),
      next: 'get_next_activity',
      arguments: { sessionId: today.activeSessionId },
      ...(nextCourse ? { waitingLesson: nextCourse.lesson } : {}),
      ...(nextPrivate ? { waitingPrivateLesson: privateLessonRef(nextPrivate) } : {}),
    });
  }
  if (nextPrivate) {
    return withGuidance(result, {
      nextStep: privateLessonStep(nextPrivate, nextCourse),
      next: 'open_draft',
      arguments: { id: nextPrivate.id },
      nextLesson: privateLessonRef(nextPrivate),
      ...(nextCourse
        ? {
            followWith: nextCourse.handoff.next,
            followWithArguments: nextCourse.handoff.arguments,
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
        'Nothing is due for review. Call get_next_activity for early practice on completed lessons, or start a new course or topic.',
      next: 'get_next_activity',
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
): Promise<CourseGuidance | undefined> {
  const incomplete = enrolled.filter((course) => !courseComplete(course));
  if (incomplete.length === 0) return;
  const currentId = currentCourseId(today);
  const recommended =
    incomplete.find((course) => course.id === currentId && course.status !== 'paused') ??
    recommendedCatalogCourse(
      incomplete.map((course) => ({
        ...course,
        current: course.id === currentId && course.status !== 'paused',
      })),
    ) ??
    incomplete[0];
  if (!recommended) return;
  const lesson = await loadCourseNextLesson(learner, recommended.id);
  if (!lesson) return;
  const paused = recommended.status === 'paused';
  const current = recommended.id === currentId;
  return {
    lesson,
    courseId: recommended.id,
    courseTitle: recommended.title,
    startNeeded: recommended.startNeeded,
    current,
    paused,
    handoff: courseHandoff(lesson, {
      id: recommended.id,
      current,
      paused,
      startNeeded: recommended.startNeeded,
    }),
  };
}

function courseHandoff(
  nextLesson: NextLesson,
  course: { id: string; current: boolean; paused: boolean; startNeeded: boolean },
): CourseHandoff {
  if (course.paused) {
    return {
      nextLesson,
      next: 'set_course_enrollment',
      arguments: { courseId: course.id, status: 'active' },
      followWith: course.current ? 'get_next_activity' : 'choose_active_course',
      ...(course.current ? {} : { followWithArguments: { courseId: course.id } }),
    };
  }
  if (course.current) return { nextLesson, next: 'get_next_activity', arguments: {} };
  return courseStudyHandoff(nextLesson, course);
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

function privateLessonStep(lesson: OpenPrivateLesson, nextCourse: CourseGuidance | undefined) {
  const series = lesson.seriesTitle ? ` in ${lesson.seriesTitle}` : '';
  const start = `Nothing is due for review. Next is ${lesson.title}${series} with id ${lesson.id}. Call open_draft to start that lesson.`;
  if (!nextCourse) return start;
  return `${start} You can also ${uncapitalize(courseAction(nextCourse))}.`;
}

function lessonName(next: CourseGuidance) {
  return next.lesson.courseId === next.courseId
    ? `${next.lesson.title} in ${next.courseTitle}`
    : `${next.lesson.title} as a prerequisite for ${next.courseTitle}`;
}

function courseLessonStep(next: CourseGuidance) {
  return `Nothing is due for review. Next is ${lessonName(next)}. ${courseAction(next)}.`;
}

function courseAction(next: CourseGuidance) {
  const named = lessonName(next);
  const courseId = next.courseId;
  if (next.paused && next.current) {
    return `Call set_course_enrollment with courseId ${courseId} and status active, then get_next_activity for ${named}`;
  }
  if (next.paused) {
    return `Call set_course_enrollment with courseId ${courseId} and status active, then choose_active_course, then get_next_activity for ${named}`;
  }
  if (next.startNeeded) {
    return `Call start_course with courseId ${courseId}, then get_next_activity for ${named}`;
  }
  if (!next.current) {
    return `Call choose_active_course with courseId ${courseId}, then get_next_activity for ${named}`;
  }
  return `Call get_next_activity to continue ${named}`;
}

function activeSessionStep(sessionId: string, privateLesson: OpenPrivateLesson | undefined) {
  const resume = `Nothing is due for review. A lesson is already in progress. Call get_next_activity with sessionId ${sessionId} to continue.`;
  if (!privateLesson) return resume;
  return `${resume} ${privateLesson.title} is also waiting. Call open_draft with id ${privateLesson.id}.`;
}

function uncapitalize(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1);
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

function numberField(body: object, key: string) {
  const value = (body as Record<string, unknown>)[key];
  return typeof value === 'number' ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}
