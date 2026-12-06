import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { getJson } from '../../api/query-client.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card.js';

type Draft = { id: string; title: string; kind: string; revision: number; dueAt: string | null };
type Preview = Draft & {
  objective?: string;
  explanation?: string;
  workedExample?: string;
  question?: { prompt: string; options: string[] };
  attempt?: number;
  files?: Record<string, string>;
};
export function SavedWork({ courseId }: { courseId?: string } = {}) {
  const client = useQueryClient();
  const [id, select] = useState('');
  const [feedback, setFeedback] = useState('');
  const list = useQuery({
    queryKey: ['private-drafts', courseId],
    queryFn: () =>
      getJson<Draft[]>(
        courseId ? `/api/drafts?courseId=${encodeURIComponent(courseId)}` : '/api/drafts',
        'Could not load saved work.',
      ),
    refetchOnWindowFocus: courseId ? 'always' : true,
  });
  const preview = useQuery({
    queryKey: ['private-draft', id],
    enabled: Boolean(id),
    queryFn: () => getJson<Preview>('/api/drafts/' + id, 'Could not open this draft.'),
  });
  const answer = useMutation({
    mutationFn: async (option: number) => {
      const current = preview.data;
      if (!current) throw new Error('Reopen your lesson.');
      const response = await apiFetch('/api/drafts/' + current.id + '/answers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: current.revision, attempt: current.attempt, option }),
      });
      if (!response.ok) throw new Error('Reopen your lesson to get the current question.');
      return (await response.json()) as { correct: boolean; feedback: string };
    },
    onSuccess: (result) =>
      setFeedback((result.correct ? 'Correct. ' : 'Incorrect. ') + result.feedback),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['private-draft', id] }),
        client.invalidateQueries({ queryKey: ['private-drafts'] }),
      ]),
  });
  if (!list.data?.length) return null;
  const current = preview.data;
  return (
    <Card id={courseId ? 'extra-lessons' : undefined}>
      <CardHeader>
        <CardTitle>{courseId ? 'Extra lessons' : 'Saved work'}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="divide-y">
          {list.data.map((item) => (
            <li key={item.id} className="py-2 first:pt-0 last:pb-0">
              <button
                className="break-words text-left underline-offset-4 hover:underline focus-visible:outline-ring"
                type="button"
                onClick={() => {
                  select(item.id);
                  setFeedback('');
                  answer.reset();
                }}
              >
                {item.title}
              </button>
              {item.dueAt && Date.parse(item.dueAt) <= Date.now() ? ' · Review due' : ''}
            </li>
          ))}
        </ul>
        {preview.error || answer.error ? (
          <p role="alert">{preview.error?.message ?? answer.error?.message}</p>
        ) : null}
        {current ? (
          <article className="space-y-3 rounded-xl border bg-muted/30 p-4">
            <h3 className="font-medium">{current.title}</h3>
            {current.question ? (
              <>
                <p>Private AI lesson</p>
                <p>{current.objective}</p>
                <p className="whitespace-pre-line">{current.explanation}</p>
                <p className="whitespace-pre-line">{current.workedExample}</p>
                <p>{current.question.prompt}</p>
                {current.question.options.map((option, i) => (
                  <Button
                    key={option}
                    variant="outline"
                    disabled={answer.isPending}
                    onClick={() => answer.mutate(i)}
                  >
                    {option}
                  </Button>
                ))}
                <p role="status">{feedback}</p>
              </>
            ) : (
              <>
                <a
                  className="underline"
                  href={`/api/drafts/${current.id}/preview/${current.revision}`}
                >
                  Preview course
                </a>
                {Object.entries(current.files ?? {}).map(([name, source]) => (
                  <details key={name}>
                    <summary>{name}</summary>
                    <pre className="overflow-auto whitespace-pre-wrap">{source}</pre>
                  </details>
                ))}
              </>
            )}
          </article>
        ) : null}
      </CardContent>
    </Card>
  );
}
