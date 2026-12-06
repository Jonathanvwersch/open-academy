import type { SessionPayload } from '@open-academy/engine/api';
import { Link } from '@tanstack/react-router';
import { AcademyMascot } from '../../components/academy-mascot.js';
import { Alert, AlertDescription } from '../../components/ui/alert.js';
import { Button } from '../../components/ui/button.js';
import { XpGoalBar } from './xp-goal-bar.js';

export function SessionCompletion({
  xp,
  sessionId,
  deferredReviewId,
  onFinish,
  finishing,
  error,
}: {
  xp: SessionPayload['xp'];
  sessionId: string;
  deferredReviewId?: string;
  onFinish: () => void;
  finishing: boolean;
  error?: string;
}) {
  if (deferredReviewId) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">Reviews are paused</h1>
        <Button asChild>
          <Link
            to="/session/$id"
            params={{ id: sessionId }}
            search={{ activity: deferredReviewId }}
          >
            Review now
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link to="/">Back to Learn</Link>
        </Button>
      </section>
    );
  }
  const sessionXp = `${xp.session < 0 ? '−' : '+'}${Math.abs(xp.session)} XP`;
  const activityResults = xp.activityResults ?? [];
  const todayXp = xp.today < 0 ? `−${Math.abs(xp.today)}` : xp.today;

  return (
    <section className="space-y-4">
      <AcademyMascot celebrating className="size-28" />
      <h1 className="text-3xl font-semibold">Session complete</h1>
      <p className="text-4xl font-bold">{sessionXp}</p>
      {activityResults.map(({ id, amount, reason }) => {
        const label =
          reason === 'perfect_bonus'
            ? 'Perfect bonus'
            : 'Answers were too quick to be careful work';
        return (
          <p key={id} className="text-muted-foreground">
            {activityResults.length === 1
              ? label
              : `${amount < 0 ? '−' : '+'}${Math.abs(amount)} XP · ${label}`}
          </p>
        );
      })}
      <p className="text-muted-foreground">
        Today: {todayXp} / {xp.goal} XP
      </p>
      <XpGoalBar today={xp.today} goal={xp.goal} previousToday={xp.today - xp.session} />
      {xp.today >= xp.goal ? <p className="font-medium">Daily goal reached</p> : null}
      <p className="text-muted-foreground">Your progress has been saved.</p>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button type="button" onClick={onFinish} loading={finishing}>
        Finish session
      </Button>
    </section>
  );
}
