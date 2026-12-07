import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { getJson } from '../../api/query-client.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../components/ui/dialog.js';
import { RadioGroup, RadioGroupItem } from '../../components/ui/radio-group.js';

export type Draft = {
  id: string;
  title: string;
  kind: 'course' | 'lesson';
  revision: number;
  dueAt: string | null;
  publishedVersion?: number | null;
};
type Lesson = Draft & {
  kind: 'lesson';
  explanation: string;
  workedExample: string;
  question: { prompt: string; options: string[] };
  attempt: number;
};
type Preview = Lesson | (Draft & { kind: 'course' });

export function useLibraryDrafts() {
  return useQuery({
    queryKey: ['private-drafts'],
    queryFn: ({ signal }) =>
      getJson<Draft[]>('/api/drafts', 'Could not load your lessons and drafts.', signal),
  });
}

export function LibraryItem({ id }: { id: string }) {
  const preview = useQuery({
    queryKey: ['private-draft', id],
    queryFn: ({ signal }) =>
      getJson<Preview>(
        `/api/drafts/${encodeURIComponent(id)}`,
        'Could not open this item.',
        signal,
      ),
  });
  if (preview.isPending) return <p role="status">Loading…</p>;
  if (preview.isError) return <p role="alert">{preview.error.message}</p>;

  const current = preview.data;
  return current.kind === 'lesson' ? (
    <StandaloneLesson lesson={current} />
  ) : (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">{current.title}</h1>
      <Button asChild variant="outline">
        <a href={`/api/drafts/${current.id}/preview/${current.revision}`}>Preview course</a>
      </Button>
    </section>
  );
}

function StandaloneLesson({ lesson }: { lesson: Lesson }) {
  const client = useQueryClient();
  const [selection, setSelection] = useState<{
    attempt: number;
    revision: number;
    option: string;
  }>();
  const answer = useMutation({
    mutationFn: async ({ current, option }: { current: Lesson; option: number }) => {
      const response = await apiFetch(`/api/drafts/${current.id}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: current.revision, attempt: current.attempt, option }),
      });
      if (!response.ok) throw new Error('Could not save your answer. Please try again.');
      return (await response.json()) as { correct: boolean; feedback: string };
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['private-draft', lesson.id] }),
        client.invalidateQueries({ queryKey: ['private-drafts'] }),
      ]),
  });
  const graded = answer.data;
  const current = graded ? answer.variables.current : lesson;
  const selected =
    selection?.attempt === current.attempt && selection?.revision === current.revision
      ? selection.option
      : '';
  return (
    <article className="space-y-6">
      <header className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
        <p className="max-w-prose whitespace-pre-line leading-relaxed">{lesson.explanation}</p>
        <div className="space-y-1 rounded-lg border bg-muted/35 px-4 py-3">
          <h2 className="font-medium">Worked example</h2>
          <p className="max-w-prose whitespace-pre-line leading-relaxed">{lesson.workedExample}</p>
        </div>
      </header>
      <Card>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (selected && !graded && !answer.isPending) {
                answer.mutate({ current, option: Number(selected) });
              }
            }}
          >
            <h2 id="practice-prompt" className="text-lg font-semibold">
              {current.question.prompt}
            </h2>
            <RadioGroup
              aria-labelledby="practice-prompt"
              value={selected}
              disabled={answer.isPending || Boolean(graded)}
              onValueChange={(option) =>
                setSelection({ attempt: current.attempt, revision: current.revision, option })
              }
            >
              {current.question.options.map((option, i) => (
                <label
                  key={option}
                  htmlFor={`practice-option-${i}`}
                  className="flex items-start gap-3 rounded-lg border px-4 py-3 has-data-[state=checked]:border-primary/60 has-data-[state=checked]:bg-muted/40"
                >
                  <RadioGroupItem id={`practice-option-${i}`} className="mt-1" value={String(i)} />
                  <span className="min-w-0 break-words">{option}</span>
                </label>
              ))}
            </RadioGroup>
            {answer.error && (
              <p role="alert" className="text-sm text-destructive">
                {answer.error.message}
              </p>
            )}
            {graded ? (
              <>
                <p role="status" className="rounded-lg bg-muted/55 px-4 py-3 text-sm">
                  <strong>{graded.correct ? 'Correct.' : 'Incorrect.'}</strong> {graded.feedback}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  disabled={answer.isPending}
                  onClick={() => {
                    setSelection(undefined);
                    answer.reset();
                  }}
                >
                  {current.question.prompt === lesson.question.prompt
                    ? 'Practice again'
                    : 'Next question'}
                </Button>
              </>
            ) : (
              <Button type="submit" loading={answer.isPending} disabled={!selected}>
                Check answer
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
      <DeleteLesson lesson={lesson} />
    </article>
  );
}

function DeleteLesson({ lesson }: { lesson: Lesson }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const deletion = useMutation({
    mutationFn: async () => {
      const response = await apiFetch(`/api/drafts/${lesson.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Could not delete this lesson. Please try again.');
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['private-drafts'] });
      await navigate({ to: '/courses', search: {}, replace: true });
      client.removeQueries({ queryKey: ['private-draft', lesson.id] });
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!deletion.isPending) {
          if (next) deletion.reset();
          setOpen(next);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
          Delete lesson
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby="delete-lesson-description">
        <DialogTitle>Delete this lesson?</DialogTitle>
        <p id="delete-lesson-description" className="mt-2 text-sm text-muted-foreground">
          This permanently deletes “{lesson.title}” and its scheduled review.
        </p>
        {deletion.error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {deletion.error.message}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={deletion.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={deletion.isPending}
            onClick={() => deletion.mutate()}
          >
            Delete lesson
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
