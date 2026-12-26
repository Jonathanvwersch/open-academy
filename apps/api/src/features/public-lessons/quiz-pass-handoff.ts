import type { EngineLearner, EngineResult } from '@open-academy/engine';
import { nextAuthoredLesson } from './next-lesson-handoff.js';

type Topic = { conceptId?: string; title?: string; hasLesson?: boolean; status?: string };
type CourseDetail = {
  course?: { id?: string; title?: string };
  foundations?: Topic[];
  units?: Array<{ topics?: Topic[] }>;
};

export function graduationNextStep(title: string) {
  return `You finished ${title}. Call get_course_progress to choose what to study next.`;
}

export async function presentLessonQuizPass(
  learner: Pick<EngineLearner, 'course'>,
  result: EngineResult,
): Promise<EngineResult> {
  if (result.status >= 400 || !isRecord(result.body) || !lessonQuizPassed(result.body)) {
    return result;
  }
  if (result.body.activityCompleted !== true) {
    return {
      ...result,
      body: {
        ...result.body,
        next: 'get_next_activity',
        nextStep:
          'The pass is saved. Resume the original activity with get_next_activity using its sessionId before announcing progression.',
      },
    };
  }
  const course = lessonCourse(result.body);
  if (!course) return result;
  const detail = await loadCourseDetail(learner, course.id);
  if (!detail) return result;
  const next = nextAuthoredLesson(detail);
  if (
    !next &&
    detail.units?.some((unit) => unit.topics?.some((topic) => topic.status === 'locked'))
  ) {
    return result;
  }
  if (!next) {
    return {
      ...result,
      body: {
        ...result.body,
        nextStep: graduationNextStep(detail.course?.title ?? course.title),
      },
    };
  }
  return {
    ...result,
    body: {
      ...result.body,
      nextLesson: {
        conceptId: next.conceptId,
        title: next.title,
        courseId: next.courseId ?? course.id,
      },
      next: 'get_next_activity',
      arguments: {},
      nextStep: `You passed this quiz. Next is ${next.title}. Call get_next_activity to continue.`,
    },
  };
}

function lessonQuizPassed(body: Record<string, unknown>) {
  const run = body.run;
  if (!isRecord(run)) return false;
  if (run.status === 'completed') return true;
  const quiz = run.quiz;
  return isRecord(quiz) && isRecord(quiz.last) && quiz.last.passed === true;
}

function lessonCourse(body: Record<string, unknown>) {
  if (!isRecord(body.course) || typeof body.course.id !== 'string' || !body.course.id) return;
  return {
    id: body.course.id,
    title: typeof body.course.title === 'string' ? body.course.title : 'this course',
  };
}

async function loadCourseDetail(
  learner: Pick<EngineLearner, 'course'>,
  courseId: string,
): Promise<CourseDetail | undefined> {
  try {
    const result = await learner.course({ courseId });
    if (result.status >= 400 || !isRecord(result.body)) return;
    return result.body as CourseDetail;
  } catch {
    return;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}
