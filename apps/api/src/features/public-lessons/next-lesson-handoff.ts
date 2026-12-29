import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type {
  ActiveSessionPayload,
  CourseCatalogPayload,
  TodayPayload,
} from '@open-academy/engine/api';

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

type Topic = {
  courseId?: string;
  conceptId?: string;
  title?: string;
  hasLesson?: boolean;
  status?: string;
  needs?: Array<{ id: string }>;
};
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
}) {
  const unfinished = (topic: Topic) =>
    topic.conceptId && topic.title && topic.hasLesson !== false && topic.status !== 'complete';
  const unit = detail.units?.flatMap((unit) => unit.topics ?? []).find(unfinished);
  const next =
    unit?.status === 'locked'
      ? detail.foundations?.find(
          (topic) =>
            topic.courseId &&
            topic.status !== 'locked' &&
            unfinished(topic) &&
            (!unit.needs || unit.needs.some((need) => need.id === topic.conceptId)),
        )
      : unit;
  if (!next?.conceptId || !next.title) return;
  return { conceptId: next.conceptId, title: next.title, courseId: next.courseId };
}

export function courseStudyHandoff(
  nextLesson: NextLesson,
  { id: courseId, current, startNeeded }: { id: string; current: boolean; startNeeded?: boolean },
): NextLessonHandoff {
  if (startNeeded)
    return {
      nextLesson,
      next: 'start_course',
      arguments: { courseId },
    };
  if (current) return { nextLesson, next: 'get_next_activity', arguments: {} };
  return {
    nextLesson,
    next: 'choose_active_course',
    arguments: { courseId },
    followWith: 'get_next_activity',
  };
}

export function planStudyHandoff(nextLesson: NextLesson): NextLessonHandoff {
  return { nextLesson, next: 'get_next_activity', arguments: {} };
}

export function listLessonsHandoff(
  lesson: { lessonId: string; title: string; courseId: string } | undefined,
  study: boolean,
) {
  if (!lesson) return;
  const nextLesson = {
    lessonId: lesson.lessonId,
    conceptId: lesson.lessonId,
    title: lesson.title,
    courseId: lesson.courseId,
  };
  return { nextLesson, ...lessonAction(lesson, study) };
}

export function lessonAction(lesson: { lessonId: string; courseId: string }, study: boolean) {
  return study
    ? { next: 'study_topic', arguments: { topicId: lesson.lessonId } }
    : { next: 'read_lesson', arguments: { lessonId: lesson.lessonId, courseId: lesson.courseId } };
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
  const activity = plan.plan?.activities?.find((item) => item.conceptId && item.conceptTitle);
  const owner = activity?.courseId ?? courseId;
  if (!owner || !activity?.conceptId || !activity.conceptTitle) return;
  return { conceptId: activity.conceptId, title: activity.conceptTitle, courseId: owner };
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
    return { ...lesson, courseId: lesson.courseId ?? detail.course?.id ?? courseId };
  } catch {
    return;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

export async function courseSelectionResult(
  learner: Pick<EngineLearner, 'activeSession' | 'course'>,
  courseId: string,
  result: EngineResult,
  nextStep: string,
): Promise<EngineResult> {
  if (result.status >= 400 || !isRecord(result.body)) return result;
  if (result.body.completed === true)
    return {
      ...result,
      body: {
        courseId,
        method: result.body.method,
        next: 'get_course_progress',
        arguments: { courseId },
        nextStep:
          'This course is complete. Call get_course_progress to review it or choose another course.',
      },
    };
  const active = await learner.activeSession();
  if (active.body && active.status < 400) {
    const lesson = await loadCourseNextLesson(learner, courseId);
    if (lesson)
      return {
        ...result,
        body: {
          ...result.body,
          nextLesson: lesson,
          next: 'study_topic',
          arguments: { topicId: lesson.conceptId, returnCourse: courseId },
          nextStep:
            'Call study_topic for the selected lesson. Use its sessionId with get_next_activity to stay in that lesson.',
        },
      };
  }
  return {
    ...result,
    body: { ...result.body, nextStep, next: 'get_next_activity', arguments: {} },
  };
}

export async function chooseActiveCourse(
  l: EngineLearner,
  body: { courseId: string },
): Promise<EngineResult> {
  const result = await l.setActiveCourse({ body });
  if (result.status >= 400) return result;
  // Reading today initializes the guest enrollment before checking the catalog.
  await l.today();
  const catalog = await l.courseCatalog();
  const subjects = (catalog.body as CourseCatalogPayload)?.subjects;
  const selected = subjects
    ?.flatMap((subject) => subject.courses)
    .find((course) => course.id === body.courseId);
  if (selected?.startNeeded) {
    return {
      ...result,
      body: {
        ...body,
        next: 'start_course',
        arguments: body,
        nextStep:
          'Call start_course to begin from the first topic, then follow the returned next step. Offer start_placement if the learner wants a placement check.',
      },
    };
  }
  return courseSelectionResult(
    l,
    body.courseId,
    selected?.status === 'completed' ? { ...result, body: { ...body, completed: true } } : result,
    'Call get_next_activity now to start or resume studying this course.',
  );
}

export async function activeStudyHandoff(learner: EngineLearner) {
  const active = await learner.activeSession().catch(() => undefined);
  if (!active) return;
  const session = active.body as ActiveSessionPayload | null;
  if (active.status >= 400 || !session?.id) return;
  return {
    nextStep: 'Resume the lesson already in progress.',
    next: 'get_next_activity',
    arguments: { sessionId: session.id },
  };
}
