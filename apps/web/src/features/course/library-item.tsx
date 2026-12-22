import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { getJson } from '../../api/query-client.js';
import { PageSkeleton } from '../../components/skeletons.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { MultipleChoiceInput } from '../exercises/exercise-option-inputs.js';
import { FeedbackPanel } from '../exercises/feedback-panel.js';
import { LessonBlock } from '../lessons/lesson-block.js';
import { LessonMarkdown } from '../lessons/lesson-markdown.js';
import { DeleteSavedLessons } from './delete-saved-lessons.js';
import { libraryDraftKey, libraryDraftsKey, useLibraryDrafts } from './library-queries.js';
import { type Draft, organizeSavedLessons } from './saved-lesson-series.js';

type Lesson = Draft & {
  kind: 'lesson';
  explanation: string;
  workedExample: string;
  question: { prompt: string; options: string[] };
  attempt: number;
};
type Preview = Lesson | (Draft & { kind: 'course' });

export function LibraryItem({ id }: { id: string }) {
  const preview = useQuery({
    queryKey: libraryDraftKey(id),
    queryFn: ({ signal }) =>
      getJson<Preview>(
        `/api/drafts/${encodeURIComponent(id)}`,
        'Could not open this item.',
        signal,
      ),
  });
  if (preview.isPending) return <PageSkeleton />;
  if (!preview.data)
    return (
      <Card data-layout-error>
        <CardContent className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            {preview.error.message}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={preview.isFetching}
            onClick={() => void preview.refetch()}
          >
            Try again
          </Button>
        </CardContent>
      </Card>
    );

  const current = preview.data;
  return current.kind === 'lesson' ? (
    <SavedLesson lesson={current} />
  ) : (
    <CourseDraft course={current} />
  );
}

function CourseDraft({ course }: { course: Draft & { kind: 'course' } }) {
  const navigate = useNavigate();
  const drafts = useLibraryDrafts();
  const listed = drafts.data?.find((draft) => draft.id === course.id);
  const published = listed ? listed.revision === listed.publishedVersion : undefined;
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">{course.title}</h1>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline">
          <a href={`/api/drafts/${course.id}/preview/${course.revision}`}>Preview course</a>
        </Button>
        <DeleteSavedLessons
          target={{ kind: 'course', id: course.id, title: course.title, published }}
          onDeleted={() => navigate({ to: '/courses', search: {}, replace: true })}
        />
      </div>
    </section>
  );
}

function SavedLesson({ lesson }: { lesson: Lesson }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const drafts = useLibraryDrafts();
  const group = organizeSavedLessons(drafts.data ?? []).groups.find((group) =>
    group.lessons.some(({ draft }) => draft.id === lesson.id),
  );
  const index = group?.lessons.findIndex(({ draft }) => draft.id === lesson.id) ?? -1;
  const entry = group?.lessons[index];
  const next = group?.lessons[index + 1];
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
      return (await response.json()) as {
        correct: boolean;
        feedback: string;
        passComplete?: boolean;
        retry?: boolean;
      };
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: libraryDraftKey(lesson.id) }),
        client.invalidateQueries({ queryKey: libraryDraftsKey }),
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
      <header className="space-y-1">
        <Link
          to="/courses"
          search={{}}
          hash="library-lessons"
          className="text-sm text-muted-foreground hover:underline"
        >
          {group?.title ?? lesson.series?.title ?? 'Lessons'}
        </Link>
        <h1 className="text-3xl font-semibold">{entry?.title ?? lesson.title}</h1>
      </header>
      <LessonBlock kind="intuition" md={lesson.explanation} />
      <LessonBlock kind="worked" md={lesson.workedExample} />
      <LessonBlock kind="check">
        <form
          aria-labelledby="saved-lesson-prompt"
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (selected && !graded && !answer.isPending) {
              answer.mutate({ current, option: Number(selected) });
            }
          }}
        >
          <div id="saved-lesson-prompt">
            <LessonMarkdown>{current.question.prompt}</LessonMarkdown>
          </div>
          <MultipleChoiceInput
            exercise={{ id: `saved-lesson-${current.id}` }}
            orderedOptions={current.question.options.map((text, index) => ({
              id: String(index),
              text,
            }))}
            selected={selected ? [selected] : []}
            setSelected={([option]) =>
              setSelection({ attempt: current.attempt, revision: current.revision, option })
            }
            locked={Boolean(graded)}
            inputsLocked={answer.isPending || Boolean(graded)}
            answerOptions={
              graded
                ? { selected: [selected], correct: graded.correct ? [selected] : undefined }
                : undefined
            }
          />
          {answer.error && (
            <p role="alert" className="text-sm text-destructive">
              {answer.error.message}
            </p>
          )}
          {graded ? (
            <>
              <FeedbackPanel result={{ correct: graded.correct, feedback: graded.feedback }} />
              <Button
                type="button"
                variant="outline"
                disabled={answer.isPending}
                onClick={() => {
                  setSelection(undefined);
                  answer.reset();
                }}
              >
                {graded.correct
                  ? graded.passComplete
                    ? 'Practice again'
                    : 'Next question'
                  : 'Try again'}
              </Button>
            </>
          ) : (
            <Button type="submit" loading={answer.isPending} disabled={!selected}>
              Check answer
            </Button>
          )}
        </form>
      </LessonBlock>
      {next && (
        <Button asChild variant="outline" className="h-auto min-h-9 whitespace-normal text-left">
          <Link to="/courses" search={{ item: next.draft.id }}>
            Next lesson · {next.title}
          </Link>
        </Button>
      )}
      <div>
        <DeleteSavedLessons
          target={{ kind: 'lesson', id: lesson.id, title: entry?.title ?? lesson.title }}
          onDeleted={() => navigate({ to: '/courses', search: {}, replace: true })}
        />
      </div>
    </article>
  );
}
