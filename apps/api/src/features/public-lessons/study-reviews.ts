import type { EngineResult } from '@open-academy/engine';
import type { TodayPayload } from '@open-academy/engine/api';

type SkillReviews = {
  dueNow: number;
  queue: Array<{ dueOn: string; diagnosticId: string }>;
};

export function skillReviewFields(result: EngineResult | undefined, body: Record<string, unknown>) {
  const payload = result?.body as { skillReviews?: SkillReviews } | undefined;
  const skillReviews = result?.status === 200 ? payload?.skillReviews : undefined;
  if (!skillReviews) return { count: 0 };
  const upcoming = Array.isArray(body.upcoming)
    ? body.upcoming.map((day: { date: string; count: number }) => ({
        ...day,
        count: day.count + skillReviews.queue.filter((item) => item.dueOn === day.date).length,
      }))
    : undefined;
  const first = skillReviews.dueNow > 0 ? skillReviews.queue[0] : undefined;
  return {
    count: skillReviews.dueNow,
    fields: { skillReviews, ...(upcoming ? { upcoming } : {}) },
    handoff: first
      ? {
          next: 'read_skill_map',
          arguments: { diagnosticId: first.diagnosticId },
          nextStep:
            'Open the first due skill with read_skill_map. Ask a review question and save the answer with update_skill_evidence using phase review.',
        }
      : undefined,
  };
}

export function planNextStep(plan: TodayPayload, privateCount = 0) {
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
    return `You finished ${course.title}. Call get_course_progress to choose what to study next.`;
  }
  if (course && course.topicsDone === 0 && title) {
    return `Start ${title}. It is enrolled and not started yet.`;
  }
  return title
    ? `Continue ${title}. The next work is in ${plan.unitTitle}.`
    : 'Continue the current course.';
}

export function reviewsNextStep(dueReviews: number, privateCount = 0) {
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
