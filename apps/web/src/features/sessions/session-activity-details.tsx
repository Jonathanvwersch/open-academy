import type { SessionActivity } from '@open-academy/engine/api';
import { Markdown } from '../../components/markdown.js';
import { sessionActivityLabel } from './activity-label.js';

export function sessionActivityDetails(
  activity: SessionActivity | undefined,
  projectTitle?: string,
) {
  const headerTopics = activity?.allReviewTopics ?? activity?.reviewTopics ?? [];
  const isMixedReview = activity?.kind === 'review' && headerTopics.length >= 2;
  const reviewTopicTitles = headerTopics.map((topic) => topic.title).join(', ');
  const activityTitle =
    activity &&
    ((isMixedReview ? 'Mixed review' : undefined) ??
      (activity.kind === 'mixed_quiz' ? 'Timed quiz' : undefined) ??
      (activity.kind === 'lab' ? projectTitle : undefined) ??
      activity.multistep?.title ??
      activity.conceptTitle ??
      (activity.kind === 'paper'
        ? 'Paper reading'
        : activity.kind === 'review'
          ? 'Review'
          : activity.kind === 'lab'
            ? 'Project'
            : ['quick_check', 'assessment'].includes(activity.kind)
              ? 'Quiz'
              : sessionActivityLabel(activity.kind)));
  return { activityTitle, headerTopics, isMixedReview, reviewTopicTitles };
}

export function renderMultistepContext(context?: string) {
  if (context === undefined) return undefined;
  return (
    <>
      <div className="hidden rounded-lg border bg-card p-4 md:block">
        <p className="text-sm font-medium">Context</p>
        <div className="mt-2">
          <Markdown>{context}</Markdown>
        </div>
      </div>
      <details className="rounded-lg border bg-card p-4 md:hidden">
        <summary className="cursor-pointer text-sm font-medium">Problem context</summary>
        <div className="mt-3">
          <Markdown>{context}</Markdown>
        </div>
      </details>
    </>
  );
}
