import type { ReviewsPayload, ReviewTopic, TodayPayload } from '@open-academy/engine/api';
import { savedReviewHandoff } from '../mcp-review-handoff.js';

export function planNextStep(plan: TodayPayload, privateCount = 0) {
  if (plan.activeSessionId) return 'Resume the lesson already in progress.';
  if (plan.dueReviews > 0 && plan.reviewsPaused)
    return 'Reviews are paused. Wait for an explicit request to review.';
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

export function reviewsNextStep(dueReviews: number, step?: string) {
  if (!Number.isFinite(dueReviews) || dueReviews <= 0) {
    return 'Nothing is due for review. Continue the current course.';
  }
  const reviews = dueReviews === 1 ? 'review' : 'reviews';
  return `You have ${dueReviews} ${reviews} due. ${step ?? 'Start with the first one.'}`;
}

export function mergeReviewItems(body: Record<string, unknown>, items: ReviewTopic[] = []) {
  const due = items.filter((item) => item.due);
  const first = due[0];
  const summary = {
    count: due.length,
    handoff: first && !body.reviewsPaused ? savedReviewHandoff(first.conceptId) : undefined,
  };
  if (!items.length || !Array.isArray(body.topics)) return { ...summary, body };
  const reviews = body as unknown as ReviewsPayload;
  const topics = [...reviews.topics, ...items].sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const upcoming = reviews.upcoming.map((day, index) => ({
    ...day,
    count: day.count + items.filter((item) => item.dueInDays === index + 1).length,
  }));
  return { ...summary, body: { ...body, topics, upcoming } };
}
