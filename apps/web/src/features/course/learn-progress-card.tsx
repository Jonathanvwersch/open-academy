import type { LearnPayload } from '@open-academy/engine/api';
import { Link } from '@tanstack/react-router';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.js';
import { Progress } from '../../components/ui/progress.js';

function formatXpTotal(amount: number) {
  return amount < 0 ? `−${Math.abs(amount)}` : String(amount);
}

function weekdayLabel(date: string): string {
  return new Date(`${date}T12:00:00.000Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

function formatShortDate(date: string): string {
  return new Date(`${date}T12:00:00.000Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00.000Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function LearnProgressCard({
  xp,
  studyCourses,
  studyFinish,
  focusSubjectId,
  focusSubjectTitle,
}: {
  xp: LearnPayload['xp'];
  studyCourses: LearnPayload['studyCourses'];
  studyFinish: LearnPayload['today']['studyFinish'];
  focusSubjectId: string | null;
  focusSubjectTitle: string | null;
}) {
  const finishLineLabel = focusSubjectTitle
    ? `All current ${focusSubjectTitle} lessons done by`
    : 'All current lessons done by';
  const maxXp = Math.max(1, ...xp.week.flatMap((day) => [day.xp, day.goal]));
  const dayTotal = xp.week.reduce((total, day) => total + day.xp, 0);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-baseline justify-between gap-x-3">
        <CardTitle>Your progress</CardTitle>
        <Link
          to="/progress"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          View progress
        </Link>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">XP today</p>
              <p className="text-xl font-semibold">
                {formatXpTotal(xp.today)}{' '}
                <span className="text-sm font-normal text-muted-foreground">/ {xp.goal} XP</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Total XP</p>
              <p className="text-xl font-semibold">{formatXpTotal(xp.total)}</p>
            </div>
          </div>
          <Progress
            value={Math.max(0, Math.min(100, (xp.today / xp.goal) * 100))}
            aria-label="Today's XP goal"
            className="h-2"
          />
        </div>

        <div className="space-y-3 border-t pt-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-medium">This week</h2>
            <span className="text-sm text-muted-foreground">{formatXpTotal(dayTotal)} XP</span>
          </div>
          <div
            aria-label="XP earned each day this week"
            role="img"
            className="grid h-24 grid-cols-7 items-end gap-2"
          >
            {xp.week.map((day) => {
              const goalHeight = (day.goal / maxXp) * 100;
              const xpHeight = Math.max(0, Math.min(100, (day.xp / maxXp) * 100));
              return (
                <div key={day.date} className="flex h-full min-w-0 flex-col justify-end gap-1">
                  <div
                    className="relative h-16 overflow-hidden rounded-sm bg-muted"
                    title={`${formatXpTotal(day.xp)} XP earned; goal ${day.goal} XP`}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute z-10 w-full border-t border-dashed border-muted-foreground/70"
                      style={{ bottom: `${goalHeight}%` }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 rounded-sm bg-emerald-600"
                      style={{ height: `${xpHeight}%` }}
                    />
                  </div>
                  <span className="text-center text-xs text-muted-foreground">
                    {weekdayLabel(day.date)}
                  </span>
                  <span className="sr-only">
                    {day.date}: {formatXpTotal(day.xp)} of {day.goal} XP
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="space-y-3 border-t pt-5">
          <div className="flex items-baseline gap-3 text-xs text-muted-foreground">
            <span className="flex-1">Course</span>
            <span className="shrink-0">Topics</span>
            <span className="w-14 shrink-0 text-right">Finish</span>
          </div>
          <ul className="space-y-3">
            {studyCourses.map((course) => {
              const percentComplete =
                course.topicsTotal > 0
                  ? Math.round((course.topicsDone / course.topicsTotal) * 100)
                  : 0;
              const paused = Boolean(focusSubjectTitle && course.subjectId !== focusSubjectId);
              const finished = course.topicsTotal > 0 && course.topicsDone >= course.topicsTotal;
              const [status, statusLabel] = paused
                ? ['Paused', `Paused while you focus on ${focusSubjectTitle}`]
                : course.estimatedFinish
                  ? [
                      formatShortDate(course.estimatedFinish),
                      `Finishes around ${formatDate(course.estimatedFinish)} at your pace`,
                    ]
                  : finished
                    ? ['Done', 'Finished']
                    : ['Soon', 'Lessons coming soon'];
              return (
                <li key={course.id} className="space-y-1.5">
                  <div className="flex items-baseline gap-3 text-sm">
                    <Link
                      to="/courses/$courseId"
                      params={{ courseId: course.id }}
                      className="min-w-0 flex-1 break-words font-medium underline-offset-4 hover:underline"
                    >
                      {course.title}
                    </Link>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {course.topicsDone}/{course.topicsTotal}
                    </span>
                    <span
                      className="w-14 shrink-0 text-right tabular-nums text-muted-foreground"
                      title={statusLabel}
                    >
                      <span aria-hidden="true">{status}</span>
                      <span className="sr-only">{statusLabel}</span>
                    </span>
                  </div>
                  <Progress
                    value={percentComplete}
                    aria-label={`${course.title} progress`}
                    className="h-1.5"
                  />
                </li>
              );
            })}
          </ul>
          {studyFinish.atPace && studyFinish.atGoal ? (
            <p className="pt-1 text-sm text-muted-foreground">
              {studyFinish.atPace === studyFinish.atGoal
                ? `${finishLineLabel} ${formatDate(studyFinish.atPace)}`
                : `${finishLineLabel} ${formatDate(studyFinish.atPace)} at your pace, or ${formatDate(studyFinish.atGoal)} at your daily goal`}
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
