import type { CourseQueueStatus } from '@open-academy/engine/api';
import { teachingMode } from '@open-academy/engine/api';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import { Fragment, useEffect, useState } from 'react';
import { SkillMap } from '../../components/skill-map.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.js';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/dialog.js';
import { Progress } from '../../components/ui/progress.js';
import { useTutorSidebar } from '../tutor/tutor-sidebar.js';
import { buildsOnLineItems } from './builds-on-line.js';
import { CourseStartActions } from './course-start-actions.js';
import { TopicRows } from './course-topic-rows.js';
import { CourseUnitCard } from './course-unit-card.js';
import { foundationsHeading } from './foundations-heading.js';
import { useCourseEnrollment } from './mutations.js';
import { courseDetailQueryOptions } from './queries.js';
import {
  isUnitOpen,
  readCourseUnitOpenOverrides,
  writeCourseUnitOpenOverrides,
} from './week-open-state.js';

const CourseRoute = getRouteApi('/courses/$courseId');

function foundationSourceLabel(courseTitles: string[], hasMore: boolean): string {
  const titles = [...courseTitles, ...(hasMore ? ['others'] : [])];
  if (titles.length < 2) return titles[0] ?? 'other courses';
  if (titles.length === 2) return `${titles[0]} and ${titles[1]}`;
  return `${titles.slice(0, -1).join(', ')}, and ${titles.at(-1)}`;
}

function QueueStatusLine({
  queue,
  hasStartableTopics,
}: {
  queue: CourseQueueStatus;
  hasStartableTopics: boolean;
}) {
  switch (queue.kind) {
    case 'studying':
      return <p className="text-sm text-muted-foreground">Studying now</p>;
    case 'after':
      return (
        <p className="text-sm text-muted-foreground">
          Next in line after{' '}
          <Link
            to="/courses/$courseId"
            params={{ courseId: queue.courseId }}
            className="underline underline-offset-2"
          >
            {queue.courseTitle}
          </Link>
          .{hasStartableTopics ? ' You can start its unlocked topics now.' : null}
        </p>
      );
    case 'waiting':
      return (
        <p className="text-sm text-muted-foreground">
          {queue.topicCount === 0
            ? 'Waiting on prerequisites'
            : `Waiting on ${queue.topicCount} ${queue.topicCount === 1 ? 'topic' : 'topics'} from ${foundationSourceLabel(queue.courseTitles, false)}`}
        </p>
      );
    case 'paused':
      return (
        <p className="text-sm text-muted-foreground">Paused while you study {queue.subjectTitle}</p>
      );
    case 'soon':
      return <p className="text-sm text-muted-foreground">Lessons coming soon</p>;
    case 'done':
      return <p className="text-sm text-muted-foreground">Finished</p>;
  }
}

export function CoursePage() {
  const { courseId } = CourseRoute.useParams();
  const { data } = useSuspenseQuery(courseDetailQueryOptions(courseId));
  const tutorSidebar = useTutorSidebar();
  const [unitOpenOverrides, setUnitOpenOverrides] = useState(readCourseUnitOpenOverrides);
  const [foundationsOpen, setFoundationsOpen] = useState(false);
  const [confirmUnenroll, setConfirmUnenroll] = useState(false);
  const enrollment = useCourseEnrollment(courseId, data.course.title);
  const courseProgress = data.courses.find((course) => course.id === courseId);
  const topicsDone = courseProgress?.topicsDone ?? 0;
  const topicsTotal = courseProgress?.topicsTotal ?? 0;
  const showStartCard = data.status === 'not_started' || data.courseStart.needed;
  const buildsOnItems = buildsOnLineItems(data.buildsOn);
  const hasStartableTopics = data.units.some((unit) =>
    unit.topics.some(
      (topic) =>
        topic.hasLesson &&
        ['not_started', 'in_progress', 'quiz'].some((status) => status === topic.status),
    ),
  );
  useEffect(() => {
    tutorSidebar.setContext({
      page: 'course',
      pageLabel: 'Course outline',
      allowed: true,
      enabled: false,
    });
    return () => tutorSidebar.clearContext();
  }, [tutorSidebar]);
  return (
    <section className="space-y-6">
      <header className="space-y-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{data.course.title}</h1>
          <Dialog
            open={confirmUnenroll}
            onOpenChange={(open) => {
              if (!enrollment.isPending) setConfirmUnenroll(open);
            }}
          >
            {data.status === 'active' ? (
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm" disabled={enrollment.isPending}>
                  Unenroll
                </Button>
              </DialogTrigger>
            ) : !showStartCard && data.status === 'paused' ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={enrollment.isPending}
                onClick={() => enrollment.mutate('active')}
              >
                Enroll again
              </Button>
            ) : null}
            <DialogContent aria-describedby="unenroll-description">
              <DialogTitle>Unenroll from this course?</DialogTitle>
              <p id="unenroll-description" className="mt-2 text-sm text-muted-foreground">
                Open Academy will stop scheduling new lessons from “{data.course.title}”. Your
                progress and scheduled reviews are kept.
              </p>
              {enrollment.isError && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {enrollment.error.message}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={enrollment.isPending}
                  onClick={() => setConfirmUnenroll(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  loading={enrollment.isPending}
                  onClick={() =>
                    enrollment.mutate('paused', { onSuccess: () => setConfirmUnenroll(false) })
                  }
                >
                  Unenroll
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          <p className="col-span-2 max-w-prose text-sm leading-relaxed text-muted-foreground">
            {data.course.description}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t pt-3">
          {topicsTotal > 0 && (
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Progress
                aria-label="Course progress"
                className="w-16 sm:w-24"
                value={(100 * topicsDone) / topicsTotal}
              />
              <span className="tabular-nums">
                {topicsDone} of {topicsTotal} topics done
              </span>
            </div>
          )}
          {data.queue && data.status !== 'paused' && (
            <div className="flex items-center gap-3">
              {topicsTotal > 0 && (
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
              )}
              <QueueStatusLine queue={data.queue} hasStartableTopics={hasStartableTopics} />
            </div>
          )}
        </div>
        {buildsOnItems.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Builds on{' '}
            {buildsOnItems.map(({ courseId: sourceCourseId, title, separator, suffix }) => (
              <Fragment key={sourceCourseId}>
                {separator}
                <Link
                  to="/courses/$courseId"
                  params={{ courseId: sourceCourseId }}
                  className="underline underline-offset-2"
                >
                  {title}
                </Link>{' '}
                ({suffix})
              </Fragment>
            ))}
            .
          </p>
        )}
      </header>
      <SkillMap
        skills={[...data.foundations, ...data.units.flatMap((unit) => unit.topics)]
          .filter(
            (topic, index, topics) =>
              topic.skillLevel !== undefined &&
              topics.findIndex((item) => item.conceptId === topic.conceptId) === index,
          )
          .map((topic) => ({
            id: topic.conceptId,
            label: topic.title,
            level: topic.skillLevel ?? null,
            note: topic.skillLevelLabel,
            teachingMode: teachingMode(topic.skillLevel ?? null),
          }))}
      />
      {enrollment.isError && !confirmUnenroll ? (
        <p role="alert" className="text-sm text-destructive">
          {enrollment.error.message}
        </p>
      ) : null}
      {data.status === 'completed' && data.suggestedNext.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Up next</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.suggestedNext.map((course) => (
              <Link
                key={course.id}
                to="/courses/$courseId"
                params={{ courseId: course.id }}
                className="flex items-center justify-between gap-3 rounded-md border px-4 py-3 hover:bg-muted/60"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{course.title}</span>
                  <span className="block text-sm text-muted-foreground">{course.reason}</span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}
      {showStartCard ? (
        <CourseStartActions
          courseId={data.course.id}
          courseTitle={data.course.title}
          placementRunId={data.courseStart.placementRunId}
        />
      ) : null}
      {data.foundations.length > 0 ? (
        <Collapsible.Root open={foundationsOpen} onOpenChange={setFoundationsOpen}>
          <Card className="gap-0">
            <CardHeader className="p-0">
              <CardTitle className="w-full">
                <Collapsible.Trigger
                  aria-label={`${foundationsOpen ? 'Collapse' : 'Expand'} foundations`}
                  className="flex w-full items-center justify-between gap-3 rounded-t-xl px-(--card-spacing) pt-(--card-spacing) text-left data-[state=open]:pb-3 data-[state=closed]:pb-(--card-spacing) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span>{foundationsHeading(data.foundations.length)}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`size-4 shrink-0 text-muted-foreground transition-transform ${foundationsOpen ? 'rotate-180' : ''}`}
                  />
                </Collapsible.Trigger>
              </CardTitle>
            </CardHeader>
            <Collapsible.Content>
              <CardContent className="first:pt-0 p-0 last:pb-0">
                <p className="px-(--card-spacing) pb-4 text-sm text-muted-foreground">
                  Topics from other courses that this course needs. They&apos;re scheduled when a
                  unit needs them.
                </p>
                <TopicRows topics={data.foundations} />
              </CardContent>
            </Collapsible.Content>
          </Card>
        </Collapsible.Root>
      ) : null}
      <div className="space-y-4">
        {data.units.map((unit) => (
          <CourseUnitCard
            key={unit.unit}
            courseId={data.course.id}
            unit={unit}
            open={isUnitOpen(data.course.id, unit.unit, data.currentUnit, unitOpenOverrides)}
            onOpenChange={(nextOpen) => {
              const next = {
                ...unitOpenOverrides,
                [`${data.course.id}:${unit.unit}`]: nextOpen,
              };
              setUnitOpenOverrides(next);
              writeCourseUnitOpenOverrides(next);
            }}
          />
        ))}
      </div>
    </section>
  );
}
