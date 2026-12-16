import type { CourseDetailPayload } from '@open-academy/engine/api';
import { Link } from '@tanstack/react-router';
import { ChevronDown, ChevronRight, FileText, Wrench } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import { topicStatusLabels as COURSE_STATUS_LABEL } from '../../components/topic-status.js';
import { Badge } from '../../components/ui/badge.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.js';
import { localDayOrdinal } from '../../lib/local-date.js';
import { paperStatusLabel } from '../papers/queries.js';
import { CourseMetadata } from './course-metadata.js';
import { retryStatusLine } from './course-topic-rows.js';

function nextReviewLabel(nextReviewAt: string): string {
  const days = localDayOrdinal(new Date(nextReviewAt)) - localDayOrdinal(new Date());
  if (days <= 0) return 'Review due today';
  return days === 1 ? 'Next review tomorrow' : `Next review in ${days} days`;
}

export function CourseUnitCard({
  courseId,
  unit,
  open,
  onOpenChange,
}: {
  courseId: string;
  unit: CourseDetailPayload['units'][number];
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
}) {
  return (
    <Collapsible.Root open={open} onOpenChange={onOpenChange}>
      <Card className="gap-0">
        <CardHeader className="p-0">
          <CardTitle aria-label={`Unit ${unit.unit} · ${unit.title}`} className="w-full">
            <Collapsible.Trigger
              aria-label={`${open ? 'Collapse' : 'Expand'} unit ${unit.unit}`}
              className="flex w-full items-center justify-between gap-3 rounded-t-xl px-(--card-spacing) pt-(--card-spacing) text-left data-[state=open]:pb-3 data-[state=closed]:pb-(--card-spacing) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <span>
                Unit {unit.unit} · {unit.title}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
              />
            </Collapsible.Trigger>
          </CardTitle>
        </CardHeader>
        <Collapsible.Content>
          <CardContent className="first:pt-0 p-0 last:pb-0">
            {unit.intro ? (
              <p className="px-(--card-spacing) pb-4 text-sm text-muted-foreground">{unit.intro}</p>
            ) : null}
            <ol className="divide-y">
              {unit.topics.map((topic) => {
                const row = (
                  <>
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="w-9 shrink-0 pt-0.5 text-sm tabular-nums text-muted-foreground">
                        {topic.number}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <p
                          className={`font-medium ${topic.hasLesson ? '' : 'text-muted-foreground'}`}
                        >
                          {topic.title}
                          {topic.supplemental ? (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              Supplemental
                            </span>
                          ) : null}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {topic.hasLesson ? (
                            topic.retry ? (
                              <span className="text-xs text-muted-foreground">
                                {retryStatusLine(topic.retry)}
                              </span>
                            ) : topic.status === 'locked' ? (
                              <span className="text-xs text-muted-foreground">
                                {topic.needs?.some((prerequisite) => prerequisite.quiz) ? (
                                  <>
                                    Pass the{' '}
                                    {topic.needs.find((prerequisite) => prerequisite.quiz)?.title}{' '}
                                    quiz first
                                  </>
                                ) : (
                                  <>
                                    Needs{' '}
                                    {topic.needs
                                      ?.map((prerequisite) => prerequisite.title)
                                      .join(', ')}
                                  </>
                                )}
                              </span>
                            ) : topic.status !== 'not_started' ? (
                              <Badge
                                variant="secondary"
                                className={
                                  topic.status === 'complete'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : topic.status === 'quiz'
                                      ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                                      : ''
                                }
                              >
                                {topic.placedOut ? 'Placed out' : COURSE_STATUS_LABEL[topic.status]}
                              </Badge>
                            ) : null
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {topic.status === 'locked' ? (
                                <>
                                  {topic.needs?.some((prerequisite) => prerequisite.quiz) ? (
                                    <>
                                      Pass the{' '}
                                      {topic.needs.find((prerequisite) => prerequisite.quiz)?.title}{' '}
                                      quiz first
                                    </>
                                  ) : (
                                    <>
                                      Needs{' '}
                                      {topic.needs
                                        ?.map((prerequisite) => prerequisite.title)
                                        .join(', ')}
                                    </>
                                  )}{' '}
                                  ·{' '}
                                </>
                              ) : null}
                              {topic.status !== 'complete' ? 'Lesson coming soon' : null}
                            </span>
                          )}
                          {topic.status !== 'locked' && topic.mastery !== 'Not started' ? (
                            <span
                              className={`text-xs ${
                                topic.status === 'complete'
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              {topic.status === 'complete'
                                ? topic.mastery
                                : `Mastery: ${topic.mastery}`}
                              {topic.status === 'complete' && topic.nextReviewAt
                                ? ` · ${nextReviewLabel(topic.nextReviewAt)}`
                                : null}
                              {topic.skillLevel !== undefined
                                ? ` · ${topic.skillLevel}/5 ${topic.skillLevelLabel}`
                                : ''}
                            </span>
                          ) : null}
                        </div>
                        {topic.movedBack ? (
                          <p className="text-xs text-muted-foreground">
                            Moved back into your plan: you missed a question that depends on it.
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {topic.hasLesson ? (
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    ) : null}
                  </>
                );
                const rowClassName = `flex items-center justify-between gap-3 px-(--card-spacing) py-3 ${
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
                        className={`group ${rowClassName} hover:bg-muted/60`}
                      >
                        {row}
                      </Link>
                    ) : (
                      <div className={rowClassName}>{row}</div>
                    )}
                  </li>
                );
              })}
            </ol>
            {unit.papers.length > 0 ? (
              <section className="border-t" aria-label="Optional reading">
                <h3 className="px-(--card-spacing) pt-4 pb-1 text-sm font-medium text-muted-foreground">
                  Optional reading
                </h3>
                <ul className="divide-y">
                  {unit.papers.map((paper) => (
                    <li key={paper.id}>
                      <Link
                        to="/papers/$paperId"
                        params={{ paperId: paper.id }}
                        search={{ courseId }}
                        className="flex items-center justify-between gap-3 px-(--card-spacing) py-3 hover:bg-muted/60"
                      >
                        <span className="flex w-9 shrink-0 items-center">
                          <FileText aria-hidden="true" className="size-4 text-muted-foreground" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">
                            <CourseMetadata>{paper.title}</CourseMetadata>
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            <CourseMetadata>{paper.authors}</CourseMetadata> · {paper.year}
                            {' · ~'}
                            {paper.estMinutes} min
                          </span>
                        </span>
                        {paper.status === 'reading' || paper.status === 'completed' ? (
                          <Badge
                            variant="secondary"
                            className={
                              paper.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : ''
                            }
                          >
                            {paperStatusLabel(paper.status)}
                          </Badge>
                        ) : null}
                        <ChevronRight
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {unit.project ? (
              <section className="border-t" aria-label="Project">
                <h3 className="px-(--card-spacing) pt-4 pb-1 text-sm font-medium text-muted-foreground">
                  Project
                </h3>
                <ul className="divide-y">
                  <li>
                    {unit.project.available ? (
                      <Link
                        to="/projects/$projectId"
                        params={{ projectId: unit.project.id }}
                        className="flex items-center justify-between gap-3 px-(--card-spacing) py-3 hover:bg-muted/60"
                      >
                        <span className="flex w-9 shrink-0 items-center">
                          <Wrench aria-hidden="true" className="size-4 text-muted-foreground" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">
                            <CourseMetadata>{unit.project.title}</CourseMetadata>
                          </span>
                        </span>
                        {unit.project.status !== 'not_started' ? (
                          <Badge
                            variant="secondary"
                            className={
                              unit.project.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : ''
                            }
                          >
                            {unit.project.status === 'completed' ? 'Complete' : 'In progress'}
                          </Badge>
                        ) : null}
                        <ChevronRight
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      </Link>
                    ) : (
                      <div className="flex items-center justify-between gap-3 px-(--card-spacing) py-3">
                        <span className="flex w-9 shrink-0 items-center">
                          <Wrench aria-hidden="true" className="size-4 text-muted-foreground" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-muted-foreground">
                            <CourseMetadata>{unit.project.title}</CourseMetadata>
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {unit.project.authored
                              ? 'Waiting on prerequisites'
                              : 'Project coming soon'}
                          </span>
                        </span>
                      </div>
                    )}
                  </li>
                </ul>
              </section>
            ) : null}
          </CardContent>
        </Collapsible.Content>
      </Card>
    </Collapsible.Root>
  );
}
