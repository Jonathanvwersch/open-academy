import type { CourseCatalogPayload } from '@open-academy/engine/api';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { Badge } from '../../components/ui/badge.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Progress } from '../../components/ui/progress.js';
import { LibraryItem, useLibraryDrafts } from './library-item.js';
import { coursesQueryOptions } from './queries.js';
import { type Draft, organizeSavedLessons } from './saved-lesson-series.js';

const statusLabels = {
  active: 'In my courses',
  paused: 'Unenrolled',
  completed: 'Complete',
} as const;

const coursesRoute = getRouteApi('/courses/');

export function CoursesPage() {
  const { data } = useSuspenseQuery(coursesQueryOptions());
  const { item } = coursesRoute.useSearch();
  return item ? <LibraryItem key={item} id={item} /> : <MyLearning subjects={data.subjects} />;
}

export function CourseCatalog() {
  const { data } = useSuspenseQuery(coursesQueryOptions());
  const subjects = data.subjects
    .map((subject) => ({
      ...subject,
      courses: subject.courses.filter((course) => !releaseDraftId(course.id)),
    }))
    .filter((subject) => subject.courses.length);
  const CourseHeading = subjects.length > 1 ? 'h3' : 'h2';
  return (
    <section>
      <h1 className="sr-only">Browse courses</h1>
      {subjects.map((subject) => (
        <section key={subject.id} className="space-y-4 [&+section]:mt-8">
          {subjects.length > 1 ? (
            <h2 className="text-lg font-semibold tracking-tight">{subject.title}</h2>
          ) : null}
          <div className="grid gap-4 @min-[34rem]/page:grid-cols-2">
            {subject.courses.map((course) => (
              <Link
                key={course.id}
                to="/courses/$courseId"
                params={{ courseId: course.id }}
                search={{ from: 'catalog' }}
                className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="h-full group-hover:bg-muted/40">
                  <CardContent className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <CourseHeading className="font-medium leading-6">
                        {course.title}
                      </CourseHeading>
                      <ChevronRight
                        aria-hidden="true"
                        className="mt-1 size-4 shrink-0 text-muted-foreground"
                      />
                    </div>
                    <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                      {course.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      {course.topicsDone} of {course.topicsTotal} topics
                      {course.status !== 'not_started' ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <Badge variant="secondary" className="font-normal">
                            {statusLabels[course.status]}
                          </Badge>
                        </>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}

function releaseDraftId(courseId: string) {
  return /^published-([0-9a-f-]{36})-\d+--/.exec(courseId)?.[1];
}

const creationDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function CreationDate({ createdAt }: { createdAt: string }) {
  return (
    <>
      Created <time dateTime={createdAt}>{creationDateFormat.format(new Date(createdAt))}</time>
    </>
  );
}

const rowClass =
  'flex w-full items-center gap-3 px-4 py-3.5 hover:bg-muted/40 focus-visible:outline-ring sm:px-5';
function DraftRow({ draft, title = draft.title }: { draft: Draft; title?: string }) {
  const isCourse = draft.kind === 'course';
  const released = isCourse && draft.revision === draft.publishedVersion;
  const due = draft.dueAt && Date.parse(draft.dueAt) <= Date.now();
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <span className="font-medium">{title}</span>
        {(isCourse || draft.createdAt) && (
          <p className="text-sm text-muted-foreground">
            {isCourse && (released ? 'Created by you' : 'Draft')}
            {isCourse && draft.createdAt && ' · '}
            {draft.createdAt && <CreationDate createdAt={draft.createdAt} />}
          </p>
        )}
      </div>
      {due && <span className="text-xs text-primary">Review due</span>}
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </>
  );
  return (
    <li>
      {released ? (
        <a className={rowClass} href={`/api/course-releases/${draft.id}/${draft.publishedVersion}`}>
          {body}
        </a>
      ) : (
        <Link className={rowClass} to="/courses" search={{ item: draft.id }}>
          {body}
        </Link>
      )}
    </li>
  );
}

function MyLearning({ subjects }: Pick<CourseCatalogPayload, 'subjects'>) {
  const drafts = useLibraryDrafts();
  const courseDrafts = new Map(
    drafts.data?.filter((d) => d.kind === 'course').map((d) => [d.id, d]),
  );
  const lessons = organizeSavedLessons(drafts.data ?? []);
  const enrolled = subjects
    .flatMap((subject) => subject.courses)
    .filter(
      (course) =>
        course.status === 'active' ||
        course.status === 'completed' ||
        courseDrafts.has(releaseDraftId(course.id) ?? ''),
    )
    .sort((a, b) => (b.lastStudiedAt ?? 0) - (a.lastStudiedAt ?? 0));
  const represented = new Set(enrolled.map((course) => releaseDraftId(course.id)));
  const otherDrafts = [...courseDrafts.values()].filter((draft) => !represented.has(draft.id));
  return (
    <section>
      <h1 className="sr-only">Library</h1>
      <section className="space-y-3" aria-labelledby="library-courses">
        <h2 id="library-courses" className="text-lg font-semibold">
          Courses
        </h2>
        <p className="text-sm text-muted-foreground">
          Courses you join and courses you create, including drafts.
        </p>
        {enrolled.length + otherDrafts.length > 0 ? (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {enrolled.map((course) => {
              const source = releaseDraftId(course.id);
              const own = source ? courseDrafts.get(source) : undefined;
              return (
                <li key={course.id}>
                  <Link
                    to="/courses/$courseId"
                    params={{ courseId: course.id }}
                    className={rowClass}
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium">{course.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {own ? 'Created by you' : source ? 'Shared course' : 'Open Academy'}
                        {own?.createdAt && (
                          <>
                            {' '}
                            · <CreationDate createdAt={own.createdAt} />
                          </>
                        )}
                      </p>
                    </div>
                    {course.status === 'paused' ? (
                      <span className="text-sm text-muted-foreground">Unenrolled</span>
                    ) : (
                      <div className="w-24 shrink-0 space-y-1 sm:w-32">
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {course.topicsDone} of {course.topicsTotal} topics
                        </span>
                        <Progress
                          aria-label={`${course.title} progress`}
                          value={
                            course.topicsTotal ? (100 * course.topicsDone) / course.topicsTotal : 0
                          }
                        />
                      </div>
                    )}
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </Link>
                  {own && (
                    <Link
                      to="/courses"
                      search={{ item: own.id }}
                      className="inline-block px-5 pb-3 text-sm text-primary underline"
                    >
                      Open course draft
                    </Link>
                  )}
                </li>
              );
            })}
            {otherDrafts.map((d) => (
              <DraftRow key={d.id} draft={d} />
            ))}
          </ul>
        ) : (
          drafts.isSuccess && (
            <p className="text-sm text-muted-foreground">You don’t have any courses yet.</p>
          )
        )}
      </section>
      {drafts.error && <p role="alert">{drafts.error.message}</p>}
      <section className="mt-8 space-y-3" aria-labelledby="library-lessons">
        <h2 id="library-lessons" className="text-lg font-semibold">
          Lessons
        </h2>
        <p className="text-sm text-muted-foreground">
          Private lessons you save from chat, including lesson series.
        </p>
        {lessons.groups.map((group) => (
          <section key={group.id} className="space-y-2 pt-2" aria-label={group.title}>
            <h3 className="font-semibold">{group.title}</h3>
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {group.lessons.map(({ draft, title }) => (
                <DraftRow key={draft.id} draft={draft} title={title} />
              ))}
            </ul>
          </section>
        ))}
        {lessons.individual.length > 0 && (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {lessons.individual.map((d) => (
              <DraftRow key={d.id} draft={d} />
            ))}
          </ul>
        )}
        {drafts.isSuccess && !lessons.groups.length && !lessons.individual.length && (
          <p className="text-sm text-muted-foreground">You haven’t saved any lessons yet.</p>
        )}
        {drafts.isPending && <p role="status">Loading your lessons and drafts…</p>}
      </section>
    </section>
  );
}
