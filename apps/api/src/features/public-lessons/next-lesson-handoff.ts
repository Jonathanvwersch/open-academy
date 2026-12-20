import type { EngineLearner } from '@open-academy/engine';
import type { TodayPayload } from '@open-academy/engine/api';

export type NextLesson = {
  conceptId: string;
  title: string;
  courseId: string;
  lessonId?: string;
};

export type NextLessonHandoff = {
  nextLesson: NextLesson;
  next: string;
  arguments: Record<string, unknown>;
  followWith?: string;
};

type Topic = { conceptId?: string; title?: string; hasLesson?: boolean; status?: string };
type CatalogCourse = {
  id: string;
  current: boolean;
  status: string;
  topicsDone: number;
  topicsTotal: number;
};

export function nextAuthoredLesson(detail: {
  foundations?: Topic[];
  units?: Array<{ topics?: Topic[] }>;
}): { conceptId: string; title: string } | undefined {
  const topics = [
    ...(detail.foundations ?? []),
    ...(detail.units ?? []).flatMap((unit) => unit.topics ?? []),
  ];
  const next = topics.find(
    (topic) =>
      topic.conceptId && topic.title && topic.hasLesson !== false && topic.status !== 'complete',
  );
  if (!next?.conceptId || !next.title) return;
  return { conceptId: next.conceptId, title: next.title };
}

export function courseStudyHandoff(nextLesson: NextLesson, current: boolean): NextLessonHandoff {
  if (current) return { nextLesson, next: 'next_activity', arguments: {} };
  return {
    nextLesson,
    next: 'choose_active_course',
    arguments: { courseId: nextLesson.courseId },
    followWith: 'next_activity',
  };
}

export function planStudyHandoff(nextLesson: NextLesson): NextLessonHandoff {
  return { nextLesson, next: 'next_activity', arguments: {} };
}

export function listLessonsHandoff(
  lesson: { lessonId: string; title: string; courseId: string } | undefined,
  study: boolean,
): NextLessonHandoff | undefined {
  if (!lesson) return;
  const nextLesson = {
    lessonId: lesson.lessonId,
    conceptId: lesson.lessonId,
    title: lesson.title,
    courseId: lesson.courseId,
  };
  return study
    ? { nextLesson, next: 'study_topic', arguments: { topicId: lesson.lessonId } }
    : {
        nextLesson,
        next: 'read_lesson',
        arguments: { lessonId: lesson.lessonId, courseId: lesson.courseId },
      };
}

export function recommendedCatalogCourse<T extends CatalogCourse>(courses: readonly T[]) {
  const incomplete = (course: T) =>
    course.status !== 'completed' &&
    course.topicsTotal > 0 &&
    course.topicsDone < course.topicsTotal;
  return (
    courses.find((course) => course.current && incomplete(course)) ??
    courses.find((course) => course.status === 'active' && incomplete(course)) ??
    courses.find((course) => course.status === 'enrolled' && incomplete(course)) ??
    courses.find((course) => course.status === 'not_started' && incomplete(course)) ??
    courses.find((course) => course.status === 'paused' && incomplete(course))
  );
}

export function planActivityLesson(
  plan: TodayPayload,
  courseId: string | undefined,
): NextLesson | undefined {
  if (!courseId) return;
  const activity = plan.plan?.activities?.find((item) => item.conceptId && item.conceptTitle);
  if (!activity?.conceptId || !activity.conceptTitle) return;
  return { conceptId: activity.conceptId, title: activity.conceptTitle, courseId };
}

export async function loadCourseNextLesson(
  learner: Pick<EngineLearner, 'course'>,
  courseId: string,
): Promise<NextLesson | undefined> {
  try {
    const result = await learner.course({ courseId });
    if (result.status >= 400 || !isRecord(result.body)) return;
    const detail = result.body as {
      course?: { id?: string };
      foundations?: Topic[];
      units?: Array<{ topics?: Topic[] }>;
    };
    const lesson = nextAuthoredLesson(detail);
    if (!lesson) return;
    return { ...lesson, courseId: detail.course?.id ?? courseId };
  } catch {
    return;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}
