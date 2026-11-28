import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { Badge } from '../../components/ui/badge.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { coursesQueryOptions } from './queries.js';

const statusLabels = {
  active: 'In my courses',
  paused: 'Removed',
  completed: 'Complete',
} as const;

export function CoursesPage() {
  const { data } = useSuspenseQuery(coursesQueryOptions());
  const CourseHeading = data.subjects.length > 1 ? 'h3' : 'h2';

  return (
    <section className="space-y-8">
      <h1 className="sr-only">Courses</h1>
      {data.subjects.map((subject) => (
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
      ))}
    </section>
  );
}
