import { type EngineResult, localDateKey } from '@open-academy/engine';
import type { ReviewsPayload } from '@open-academy/engine/api';

type SkillReviews = {
  dueNow: number;
  queue: Array<{ label: string; dueOn: string; diagnosticId: string; skillId: string }>;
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
    dueOn: first?.dueOn,
    fields: {
      skillReviews: {
        ...skillReviews,
        queue: skillReviews.queue.map((item) => ({ ...item, title: item.label })),
      },
      ...(upcoming ? { upcoming } : {}),
    },
    handoff: first
      ? {
          next: 'read_skill_map',
          arguments: { diagnosticId: first.diagnosticId },
          nextStep: `Open the map with read_skill_map. Ask a review question for skill ${first.skillId} and save the answer with update_skill_evidence using phase review.`,
        }
      : undefined,
  };
}

type DueLesson = { id: string; title: string; dueAt: string };

export function savedReviewHandoff(conceptId: string) {
  return {
    next: 'get_next_activity',
    arguments: { reviewNow: true, reviewTopicId: conceptId },
    nextStep:
      'Use get_next_activity with the returned arguments for a saved review. During a pause, wait for an explicit request.',
  };
}

export function earliestReview(
  body: unknown,
  lessons: DueLesson[] = [],
  skills: ReturnType<typeof skillReviewFields>,
  timeZone = 'UTC',
) {
  const topics = (body as ReviewsPayload | undefined)?.topics;
  const topic = topics?.find((item) => item.due);
  let lesson: DueLesson | undefined;
  for (const item of lessons) {
    const difference = lesson ? Date.parse(item.dueAt) - Date.parse(lesson.dueAt) : 0;
    if (!lesson || difference < 0 || (difference === 0 && item.id < lesson.id)) lesson = item;
  }
  const privateFirst = lesson && (!topic || Date.parse(lesson.dueAt) <= Date.parse(topic.dueAt));
  const first = privateFirst ? lesson : topic;
  // Skills have a local calendar day only. Prefer them on a same-day tie.
  if (!first || (skills.dueOn && skills.dueOn <= localDateKey(new Date(first.dueAt), timeZone))) {
    return skills.handoff;
  }
  if ('conceptId' in first && first.kinds?.includes('recall'))
    return savedReviewHandoff(first.conceptId);
  const title = first.title.replace(/[:—]/g, ' ');
  if ('id' in first) {
    return {
      next: 'open_draft',
      arguments: { id: first.id },
      nextStep: `Start the private-lesson review for ${title} with open_draft using id ${first.id}.`,
    };
  }
  return {
    next: 'get_next_activity',
    arguments: { reviewNow: true, reviewTopicId: first.conceptId },
    nextStep: `Review ${title} with get_next_activity using reviewNow and reviewTopicId ${first.conceptId}. If reviews are paused, ask before starting.`,
  };
}
