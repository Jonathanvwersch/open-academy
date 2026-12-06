import type { CourseQueueStatus } from '@open-academy/engine/api';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import { Fragment, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.js';
import { useTutorSidebar } from '../tutor/tutor-sidebar.js';
import { buildsOnLineItems, buildsOnLineText } from './builds-on-line.js';
import { CourseStartCard } from './course-start-card.js';
import { TopicRows } from './course-topic-rows.js';
import { CourseUnitCard } from './course-unit-card.js';
import { foundationsHeading } from './foundations-heading.js';
import { useCourseEnrollment } from './mutations.js';
import { courseDetailQueryOptions } from './queries.js';
import { SavedWork } from './saved-work.js';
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
  const enrollment = useCourseEnrollment(courseId, data.course.title);
  const courseProgress = data.courses.find((course) => course.id === courseId);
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
  async function copyExtensionPrompt() {
    const prompt = [
      `Help me extend my Open Academy course ${data.course.title} (courseId: ${courseId}).`,
      'Use course_progress with this courseId to see what the course already covers. Ask me which topics I want to add and how much detail I want.',
      'For each topic we agree on, use save_private_lesson with this courseId to save a private lesson with a worked example and practice questions.',
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success('Prompt copied. Paste it into your connected AI chat.');
    } catch {
      toast.error('Could not copy the prompt.');
    }
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-col items-start justify-between gap-4 @min-[34rem]/page:flex-row @min-[34rem]/page:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{data.course.title}</h1>
          <p className="max-w-[70ch] text-sm text-muted-foreground">{data.course.description}</p>
          <p className="text-sm font-medium">
            {courseProgress?.topicsDone ?? 0} of {courseProgress?.topicsTotal ?? 0} topics done
          </p>
          <p className="text-sm text-muted-foreground">
            {buildsOnItems.length > 0 ? (
              <>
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
              </>
            ) : (
              buildsOnLineText(data.buildsOn)
            )}
          </p>
          {data.queue ? (
            <QueueStatusLine queue={data.queue} hasStartableTopics={hasStartableTopics} />
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={copyExtensionPrompt}>
            <Copy aria-hidden="true" />
            Copy AI prompt to add lessons
          </Button>
          {!showStartCard && data.status === 'active' ? (
            <Button
              type="button"
              variant="outline"
              loading={enrollment.isPending}
              onClick={() => enrollment.mutate('paused')}
            >
              Remove
            </Button>
          ) : !showStartCard && data.status === 'paused' ? (
            <Button
              type="button"
              variant="outline"
              loading={enrollment.isPending}
              onClick={() => enrollment.mutate('active')}
            >
              Add to my courses
            </Button>
          ) : null}
        </div>
      </header>
      {enrollment.isError ? (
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
      {data.course.entrySkills?.length ? (
        <section>
          <h2 className="font-semibold">Before you start</h2>
          <ul>
            {data.course.entrySkills.map((entry) => (
              <li key={entry.skill}>
                {entry.skill}{' '}
                {entry.demonstrated ? (
                  ' · Already demonstrated'
                ) : entry.topicId ? (
                  <Link
                    className="underline"
                    to="/lessons/$conceptId"
                    params={{ conceptId: entry.topicId }}
                    search={{ returnCourse: courseId }}
                  >
                    Review topic
                  </Link>
                ) : null}{' '}
                {entry.courseId && (
                  <Link
                    className="underline"
                    to="/courses/$courseId"
                    params={{ courseId: entry.courseId }}
                  >
                    Suggested course
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {data.course.outcomes?.length ? (
        <section>
          <h2 className="font-semibold">What you’ll learn</h2>
          <ul>
            {data.course.outcomes.map((outcome) => (
              <li key={outcome}>{outcome}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {showStartCard ? (
        <CourseStartCard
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
      <SavedWork key={courseId} courseId={courseId} />
    </section>
  );
}
