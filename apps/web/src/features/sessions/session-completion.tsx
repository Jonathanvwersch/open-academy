import type { SessionPayload } from '@open-academy/engine/api';
import { AcademyMascot } from '../../components/academy-mascot.js';
import { Alert, AlertDescription } from '../../components/ui/alert.js';
import { Button } from '../../components/ui/button.js';
import { XpGoalBar } from './xp-goal-bar.js';

export function SessionCompletion({
  xp,
  onFinish,
  finishing,
  error,
}: {
  xp: SessionPayload['xp'];
  onFinish: () => void;
  finishing: boolean;
  error?: string;
}) {
  const sessionXp = `${xp.session < 0 ? '−' : '+'}${Math.abs(xp.session)} XP`;

  return (
    <section className="space-y-4">
      <AcademyMascot celebrating className="size-28" />
      <h1 className="text-3xl font-semibold">Session complete</h1>
      <p className="text-4xl font-bold">{sessionXp}</p>
      {xp.activityResults?.map(({ id, amount, reason }) => (
        <p key={id} className="text-muted-foreground">
          {amount < 0 ? '−' : '+'}
          {Math.abs(amount)} XP ·{' '}
          {reason === 'perfect_bonus'
            ? 'perfect bonus'
            : 'answers were too quick to be careful work'}
        </p>
      ))}
      <p className="text-muted-foreground">
        Today: {xp.today} / {xp.goal} XP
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
