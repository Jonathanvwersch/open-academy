import type { CourseCatalogPayload } from '@open-academy/engine/api';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { Badge } from '../../components/ui/badge.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Progress } from '../../components/ui/progress.js';
import { coursesQueryOptions } from './queries.js';

const statusLabels = {
  active: 'In my courses',
  paused: 'Removed',
  completed: 'Complete',
} as const;

const coursesRoute = getRouteApi('/courses/');

export function CoursesPage() {
  const { data } = useSuspenseQuery(coursesQueryOptions());
  const { view } = coursesRoute.useSearch();
  const CourseHeading = data.subjects.length > 1 ? 'h3' : 'h2';

  return (
    <section className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-medium tracking-tight">Courses</h1>
        <nav aria-label="Course views" className="flex gap-6 border-b">
          {(['all', 'mine'] as const).map((tab) => {
            const selected = (view ?? 'all') === tab;
            return (
              <Link
                key={tab}
                to="/courses"
                search={tab === 'mine' ? { view: 'mine' } : {}}
                activeOptions={{ exact: true }}
                aria-current={selected ? 'page' : false}
                className={`border-b-2 px-1 py-2 text-sm font-medium focus-visible:outline-ring ${selected ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
              >
                {tab === 'all' ? 'All' : 'My courses'}
              </Link>
            );
          })}
        </nav>
      </header>
      {view === 'mine' ? (
        <MyCourses subjects={data.subjects} />
      ) : (
        data.subjects.map((subject) => (
          <section key={subject.id} className="space-y-4">
            {data.subjects.length > 1 ? (
              <h2 className="text-lg font-semibold tracking-tight">{subject.title}</h2>
            ) : null}
            <div className="grid gap-4 @min-[34rem]/page:grid-cols-2">
              {subject.courses.map((course) => (
                <Link
                  key={course.id}
                  to="/courses/$courseId"
                  params={{ courseId: course.id }}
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
        ))
      )}
    </section>
  );
}

function MyCourses({ subjects }: Pick<CourseCatalogPayload, 'subjects'>) {
  const enrolled = subjects
    .flatMap((subject) =>
      subject.courses
        .filter((course) => course.status === 'active' || course.status === 'completed')
        .map((course) => ({ course, subject: subject.title })),
    )
    .sort((a, b) => (b.course.lastStudiedAt ?? 0) - (a.course.lastStudiedAt ?? 0));

  if (!enrolled.length)
    return (
      <p className="text-sm text-muted-foreground">
        You haven’t added any courses yet.{' '}
        <Link to="/courses" search={{}} className="text-primary underline underline-offset-2">
          Browse all courses
        </Link>
      </p>
    );
  return (
    <section className="space-y-4">
      {enrolled.some(({ course }) => course.lastStudiedAt != null) ? (
        <h2 className="text-lg font-semibold tracking-tight">Recently studied</h2>
      ) : (
        <h2 className="sr-only">My courses</h2>
      )}
      <ul className="divide-y rounded-xl border bg-card">
        {enrolled.map(({ course, subject }) => (
          <li key={course.id}>
            <Link
              to="/courses/$courseId"
              params={{ courseId: course.id }}
              className="flex items-center gap-3 rounded-xl px-4 py-4 hover:bg-muted/40 focus-visible:outline-ring sm:px-6"
            >
              <div className="min-w-0 flex-1">
                <h3 className="break-words font-medium leading-5">{course.title}</h3>
                <span className="text-sm text-muted-foreground">{subject}</span>
              </div>
              <div className="w-24 shrink-0 space-y-1 sm:w-32">
                <span className="text-xs tabular-nums text-muted-foreground">
                  {course.topicsDone} of {course.topicsTotal} topics
                </span>
                <Progress
                  aria-label={`${course.title} progress`}
                  value={course.topicsTotal ? (100 * course.topicsDone) / course.topicsTotal : 0}
                />
              </div>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
