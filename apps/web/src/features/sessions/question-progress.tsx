import { onScreenOptions } from '@open-academy/engine/api';
import { useQuery } from '@tanstack/react-query';
import { Markdown } from '../../components/markdown.js';
import { Button } from '../../components/ui/button.js';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/dialog.js';
import { cn } from '../../lib/utils.js';
import { exerciseQueryOptions } from '../exercises/queries.js';

export type QuestionState = 'correct' | 'incorrect' | 'done' | 'current' | 'upcoming';

const stateClasses: Record<QuestionState, string> = {
  correct: 'bg-green-500',
  incorrect: 'bg-amber-500',
  done: 'bg-foreground/40',
  current: 'border-2 border-primary bg-transparent',
  upcoming: 'bg-muted-foreground/20',
};

const stateLabels: Record<QuestionState, string> = {
  correct: 'correct',
  incorrect: 'incorrect',
  done: 'completed',
  current: 'current',
  upcoming: 'upcoming',
};

export function QuestionProgress({
  questions,
  currentExerciseId,
  itemLabel = 'Question',
}: {
  questions: { id: string; state: QuestionState }[];
  currentExerciseId: string | undefined;
  itemLabel?: string;
}) {
  if (questions.length <= 1) return null;

  const currentIndex = questions.findIndex(({ id }) => id === currentExerciseId);

  return (
    <div
      data-testid="question-progress"
      className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2"
    >
      <p className="text-sm text-muted-foreground">
        {itemLabel} {Math.max(0, currentIndex) + 1} of {questions.length}
      </p>
      <ol aria-label={`${itemLabel}s`} className="flex min-w-0 max-w-full flex-wrap">
        {questions.map(({ id, state }, index) => {
          const title = `${itemLabel} ${index + 1}`;
          const label = `${title}, ${stateLabels[state]}`;
          const current = index === currentIndex;
          const canReview = !current && state !== 'current' && state !== 'upcoming';
          const dot = <span className={cn('block size-2.5 rounded-full', stateClasses[state])} />;
          return (
            <li
              key={id}
              data-state={state}
              aria-current={current ? 'step' : undefined}
              className="grid size-6 shrink-0 place-items-center"
            >
              {canReview ? (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Review ${label}`}
                      title={`Review ${title.toLowerCase()}`}
                      className="cursor-pointer"
                    >
                      {dot}
                    </Button>
                  </DialogTrigger>
                  <DialogContent
                    aria-describedby={undefined}
                    className="space-y-4 sm:max-w-2xl"
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    <DialogTitle className="pr-8">{title}</DialogTitle>
                    <CompletedQuestion exerciseId={id} />
                  </DialogContent>
                </Dialog>
              ) : (
                <>
                  {dot}
                  <span className="sr-only">{label}</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function CompletedQuestion({ exerciseId }: { exerciseId: string }) {
  const { data: exercise, isPending, refetch } = useQuery(exerciseQueryOptions(exerciseId));
  if (isPending) return <p role="status">Loading question…</p>;
  if (!exercise) {
    return (
      <div className="space-y-3">
        <p role="alert">Could not load this question.</p>
        <Button type="button" variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const options = onScreenOptions(exercise.options ?? exercise.fix_options ?? [], exercise.id);
  return (
    <>
      <Markdown>{exercise.prompt}</Markdown>
      {exercise.code ? (
        <pre className="overflow-x-auto rounded-lg bg-neutral-900 p-4 text-sm text-neutral-100">
          <code>{exercise.code}</code>
        </pre>
      ) : null}
      {options.length ? (
        <ol aria-label="Answer choices" className="list-[upper-alpha] space-y-2 pl-6">
          {options.map((option) => (
            <li key={option.id} className="pl-1">
              <Markdown inline>{option.text}</Markdown>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
}
