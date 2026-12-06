import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { Badge } from '../../components/ui/badge.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.js';
import { Progress } from '../../components/ui/progress.js';
import { StreakCard } from '../progress/streak-card.js';
import { useStartSession } from '../sessions/start-session.js';
import { CourseStartActions } from './course-start-actions.js';
import { LearnProgressCard } from './learn-progress-card.js';
import { coursesQueryOptions, invalidateSessionPlanQueries, learnQueryOptions } from './queries.js';

function formatXp(amount: number) {
  return `${amount < 0 ? '−' : '+'}${Math.abs(amount)}`;
}

export function LearnPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(learnQueryOptions());
  const { data: catalog } = useSuspenseQuery(coursesQueryOptions());
  const today = data.today;
  const focusSubjectTitle = data.focusSubjectId
    ? (data.activeSubjects.find((subject) => subject.id === data.focusSubjectId)?.title ??
      data.focusSubjectId)
    : null;
  const startSession = useStartSession(today.sessionKind);
  const startChoice = useMutation({
    mutationFn: async (focusConceptId: string) => {
      const response = await apiFetch('/api/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ focusConceptId, kind: today.sessionKind }),
      });
      if (!response.ok) throw new Error('Could not start the selected lesson');
      return response.json() as Promise<{ id: string }>;
    },
    onSuccess: ({ id }) => {
      void invalidateSessionPlanQueries(queryClient);
      return navigate({ to: '/session/$id', params: { id } });
    },
  });
  const focusSubject = useMutation({
    mutationFn: async (subjectId: string | null) => {
      const response = await apiFetch('/api/focus', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ subjectId }),
      });
      if (!response.ok) throw new Error('Could not update learning focus');
      return response.json() as Promise<{ focusSubjectId: string | null }>;
    },
    onMutate: async (subjectId) => {
      const queryKey = learnQueryOptions().queryKey;
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (current) =>
        current ? { ...current, focusSubjectId: subjectId } : current,
      );
      return { previous };
    },
    onError: (_error, _subjectId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(learnQueryOptions().queryKey, context.previous);
      }
    },
    onSettled: () => invalidateSessionPlanQueries(queryClient),
  });

  if (today.needsCourseChoice) {
    return (
      <section className="space-y-6">
        <h1 className="sr-only">Learn</h1>
        <Card>
          <CardHeader>
            <CardTitle>Choose a course</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {catalog.subjects.flatMap((subject) =>
              subject.courses.map((course) => (
                <Link
                  key={course.id}
                  to="/courses/$courseId"
                  params={{ courseId: course.id }}
                  className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Card size="sm" className="hover:border-primary/50">
                    <CardContent className="flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <h2 className="font-medium">{course.title}</h2>
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {course.description}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-medium">View course</span>
                    </CardContent>
                  </Card>
                </Link>
              )),
            )}
          </CardContent>
        </Card>
      </section>
    );
  }
  const courseToStart =
    catalog.subjects
      .flatMap((subject) => subject.courses)
      .find((course) => course.id === today.courseStart.courseId) ?? today.studyCourses[0];
  if (today.courseStart.needed && courseToStart) {
    return (
      <section className="space-y-6">
        <h1 className="sr-only">Learn</h1>
        <h2 className="text-xl font-semibold">{courseToStart.title}</h2>
        <CourseStartActions
          courseId={courseToStart.id}
          courseTitle={courseToStart.title}
          placementRunId={today.courseStart.placementRunId}
        />
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <h1 className="sr-only">Learn</h1>
      <StreakCard streak={data.streak} />
      <div className="grid gap-5 @min-[40rem]/page:grid-cols-2 @min-[40rem]/page:items-start">
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex flex-wrap items-baseline justify-between gap-x-3">
              <CardTitle>Next up</CardTitle>
              <Link
                to="/map"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Upcoming topics
              </Link>
            </CardHeader>
            <CardContent className="space-y-5">
              {data.activeSubjects.length > 1 ? (
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Study today</legend>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={data.focusSubjectId ? 'outline' : 'secondary'}
                      aria-pressed={!data.focusSubjectId}
                      disabled={focusSubject.isPending}
                      onClick={() => focusSubject.mutate(null)}
                    >
                      All
                    </Button>
                    {data.activeSubjects.map((subject) => (
                      <Button
                        key={subject.id}
                        type="button"
                        size="sm"
                        variant={data.focusSubjectId === subject.id ? 'secondary' : 'outline'}
                        aria-pressed={data.focusSubjectId === subject.id}
                        disabled={focusSubject.isPending || subject.hasLessons === false}
                        title={subject.hasLessons === false ? 'Lessons coming soon' : undefined}
                        onClick={() => focusSubject.mutate(subject.id)}
                      >
                        {subject.title}
                        {subject.hasLessons === false ? (
                          <span className="text-muted-foreground"> · soon</span>
                        ) : null}
                      </Button>
                    ))}
                  </div>
                  {focusSubject.isError ? (
                    <p role="alert" className="text-sm text-destructive">
                      {focusSubject.error.message}
                    </p>
                  ) : null}
                  {focusSubjectTitle ? (
                    <p className="text-sm text-muted-foreground">
                      Studying {focusSubjectTitle} only. Other subjects are paused until you pick
                      All.
                    </p>
                  ) : null}
                  {data.focusSubjectId && data.dueReviewsOutsideFocus > 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {data.dueReviewsOutsideFocus}{' '}
                      {data.dueReviewsOutsideFocus === 1
                        ? 'review from another subject is'
                        : 'reviews from other subjects are'}{' '}
                      waiting.{' '}
                      <Link to="/reviews" className="underline underline-offset-4">
                        Review them
                      </Link>
                    </p>
                  ) : null}
                </fieldset>
              ) : null}
              {data.activeSessionId ? (
                <Button asChild className="h-10 w-full justify-between px-4">
                  <Link to="/session/$id" params={{ id: data.activeSessionId }}>
                    {focusSubjectTitle ? `Resume ${focusSubjectTitle}` : 'Resume session'}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  className="h-10 w-full justify-between px-4"
                  onClick={() => startSession.mutate()}
                  loading={startSession.isPending}
                >
                  {focusSubjectTitle ? `Start ${focusSubjectTitle}` : 'Start learning'}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              )}
              {startSession.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {startSession.error.message}
                </p>
              ) : null}
              {data.tasks.length ? (
                <ul className="divide-y">
                  {data.tasks.map((task) => (
                    <li key={task.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary">{task.label}</Badge>
                            {task.inProgress ? <Badge variant="outline">In progress</Badge> : null}
                          </div>
                          <h2 className="font-medium leading-6">{task.title}</h2>
                          {task.reviewTopics && task.reviewTopics.length > 1 ? (
                            <p className="text-sm text-muted-foreground">
                              {task.reviewTopics.map((topic) => topic.title).join(', ')}
                            </p>
                          ) : null}
                          {task.reason ? (
                            <p className="text-sm text-muted-foreground">{task.reason}</p>
                          ) : null}
                        </div>
                        {task.activityKind !== 'paper' ? (
                          <span className="shrink-0 text-sm font-medium text-muted-foreground">
                            {formatXp(task.xp)} XP
                          </span>
                        ) : null}
                      </div>
                      {task.lessonProgress ? (
                        <div className="space-y-1.5 text-sm text-muted-foreground">
                          <Progress
                            value={task.lessonProgress.percent}
                            aria-label="Lesson progress"
                          />
                          <p>
                            {task.lessonProgress.percent}% complete
                            {task.lessonProgress.next?.kind === 'quiz'
                              ? ' · Quiz remaining'
                              : task.lessonProgress.next?.kind === 'explain'
                                ? ' · Explain it next'
                                : task.lessonProgress.next?.kind === 'step'
                                  ? ` · Step ${task.lessonProgress.next.number} next`
                                  : ''}
                          </p>
                        </div>
                      ) : null}
                      {task.prerequisites.some((prerequisite) => !prerequisite.done) ? (
                        <p className="text-sm text-muted-foreground">
                          Needs{' '}
                          {task.prerequisites
                            .filter((prerequisite) => !prerequisite.done)
                            .map((prerequisite) => prerequisite.title)
                            .join(', ')}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {today.deferredReviewId
                    ? 'Your remaining reviews are paused.'
                    : 'No tasks planned for today.'}
                </p>
              )}
              {!data.activeSessionId && data.choices.length > 1 ? (
                <div className="space-y-3 border-t pt-4">
                  <h3 className="text-sm font-medium">Or pick a lesson</h3>
                  <ul className="divide-y">
                    {data.choices.map((choice) => (
                      <li
                        key={choice.conceptId}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="min-w-0 font-medium leading-5">{choice.title}</span>
                          {choice.recommended ? (
                            <Badge variant="secondary">Recommended</Badge>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="text-sm text-muted-foreground">
                            {formatXp(choice.xp)} XP
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => startChoice.mutate(choice.conceptId)}
                            loading={
                              startChoice.isPending && startChoice.variables === choice.conceptId
                            }
                          >
                            Start
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {startChoice.isError ? (
                    <p role="alert" className="text-sm text-destructive">
                      {startChoice.error.message}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Done today</CardTitle>
            </CardHeader>
            <CardContent>
              {data.doneToday.length ? (
                <ul className="space-y-3">
                  {data.doneToday.map((item) => (
                    <li
                      key={item.activityId}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{item.title}</p>
                        {item.reviewTopics?.length ? (
                          <p className="text-muted-foreground">
                            {item.reviewTopics.map((topic) => topic.title).join(', ')}
                          </p>
                        ) : item.label !== item.title ? (
                          <p className="text-muted-foreground">{item.label}</p>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-muted-foreground">{formatXp(item.xp)} XP</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Nothing completed yet.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <LearnProgressCard
          xp={data.xp}
          studyCourses={data.studyCourses}
          studyFinish={data.today.studyFinish}
          focusSubjectId={data.focusSubjectId}
          focusSubjectTitle={focusSubjectTitle}
        />
      </div>
    </section>
  );
}
