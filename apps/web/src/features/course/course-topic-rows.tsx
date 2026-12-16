import type { CourseTopic } from '@open-academy/engine/api';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import {
  topicStatusLabels as COURSE_STATUS_LABEL,
  topicStatusClasses,
} from '../../components/topic-status.js';
import { Badge } from '../../components/ui/badge.js';

export function retryStatusLine(retry: NonNullable<CourseTopic['retry']>) {
  const retryAfter = retry.after ? Date.parse(retry.after) : Number.NaN;
  const titles = retryAfter > Date.now() ? [] : retry.reviewFirst.map(({ title }) => title);
  return `This lesson is paused. ${titles.length ? `It comes back after a review of ${titles.join(' and ')}.` : 'It comes back tomorrow.'}`;
}

export function TopicRows({ topics }: { topics: CourseTopic[] }) {
  return (
    <ol className="divide-y">
      {topics.map((topic) => {
        const row = (
          <>
            <span className="w-9 shrink-0 pt-0.5 text-sm tabular-nums text-muted-foreground">
              {topic.number}
            </span>
            <span className="min-w-0 flex-1">
              <span
                className={`block font-medium ${topic.hasLesson ? '' : 'text-muted-foreground'}`}
              >
                {topic.title}
                {topic.supplemental ? (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    Supplemental
                  </span>
                ) : null}
              </span>
              {topic.retry ? (
                <span className="text-xs text-muted-foreground">
                  {retryStatusLine(topic.retry)}
                </span>
              ) : topic.status === 'locked' ? (
                <span className="text-xs text-muted-foreground">
                  Needs {topic.needs?.map((prerequisite) => prerequisite.title).join(', ')}
                </span>
              ) : topic.status !== 'not_started' ? (
                <Badge variant="secondary" className={topicStatusClasses(topic.status)}>
                  {COURSE_STATUS_LABEL[topic.status]}
                </Badge>
              ) : null}
              {topic.skillLevel !== undefined ? (
                <span className="mt-1 block text-xs text-muted-foreground">
                  {topic.skillLevel}/5 {topic.skillLevelLabel}
                </span>
              ) : null}
            </span>
            {topic.hasLesson ? (
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            ) : null}
          </>
        );
        const className = `flex items-center justify-between gap-3 px-(--card-spacing) py-3 ${
          topic.status === 'locked' && topic.hasLesson
            ? 'text-muted-foreground opacity-60'
            : topic.status === 'complete'
              ? 'bg-emerald-50/70 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-200'
              : topic.status === 'quiz'
                ? 'bg-amber-50/70 dark:bg-amber-950/20'
                : ''
        }`;
        return (
          <li key={topic.conceptId}>
            {topic.hasLesson ? (
              <Link
                to="/lessons/$conceptId"
                params={{ conceptId: topic.conceptId }}
                search={{ from: undefined, step: undefined }}
                className={`group ${className} hover:bg-muted/60`}
              >
                {row}
              </Link>
            ) : (
              <div className={className}>{row}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
