import type { LessonPayload, LessonRunPayload } from '@open-academy/engine/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { refreshQueries } from '../../api/refresh-queries.js';
import { invalidateLearningProgressQueries } from '../course/queries.js';
import { ExerciseForm } from '../exercises/exercise-form.js';
import { FeedbackPanel } from '../exercises/feedback-panel.js';
import { LessonMarkdown as Markdown } from './lesson-markdown.js';
import { startLessonPractice, submitLessonProblem } from './mutations.js';
import { lessonRunQueryKey, lessonRunQueryOptions } from './queries.js';

type PracticeProblem = NonNullable<NonNullable<LessonRunPayload['run']>['pendingPracticeProblem']>;

export function useTopicPractice(conceptId: string, points: LessonPayload['knowledge_points']) {
  const client = useQueryClient();
  const [problem, setProblem] = useState<PracticeProblem>();
  const nextPoint = (previousId?: string) => {
    if (!points?.length) return undefined;
    const previousIndex = points.findIndex((point) => point.id === previousId);
    return points[(previousIndex + 1) % points.length]?.id;
  };
  const start = useMutation({
    mutationFn: async (pointId?: string) => {
      if (!pointId) {
        const { run } = await client.fetchQuery({
          ...lessonRunQueryOptions(conceptId),
          staleTime: 0,
        });
        if (run?.pendingPracticeProblem) return run.pendingPracticeProblem;
        pointId = nextPoint(
          run?.lastAnsweredProblem?.practiceOnly
            ? run.lastAnsweredProblem.knowledgePointId
            : undefined,
        );
      }
      if (!pointId) throw new Error('No practice question is available.');
      const run = await startLessonPractice(conceptId, { pointId });
      if (!run.pendingPracticeProblem) throw new Error('No practice question is available.');
      return run.pendingPracticeProblem;
    },
    onSuccess: (pending) => {
      setProblem(pending);
      void refreshQueries(client, { queryKey: lessonRunQueryKey(conceptId) });
    },
  });

  return {
    problem,
    isStarting: start.isPending,
    error: start.error,
    start: () => start.mutate(undefined),
    next: () => start.mutate(nextPoint(problem?.knowledgePointId)),
    close: () => {
      start.reset();
      setProblem(undefined);
    },
  };
}

export function TopicPracticeQuestion({
  conceptId,
  problem,
  loadingNext,
  onNext,
}: {
  conceptId: string;
  problem: PracticeProblem;
  loadingNext: boolean;
  onNext: () => void;
}) {
  const client = useQueryClient();
  const question = useRef<HTMLElement>(null);
  useEffect(() => question.current?.focus({ preventScroll: true }), []);
  const submit = useMutation({
    mutationFn: ({ answer, durationMs }: { answer: unknown; durationMs: number }) =>
      submitLessonProblem(conceptId, { problemId: problem.id, answer, durationMs }),
    onSuccess: () => {
      void refreshQueries(client, { queryKey: lessonRunQueryKey(conceptId) });
      void invalidateLearningProgressQueries(client);
    },
  });
  const last = submit.data?.state.lastAnsweredProblem;
  const result = last?.id === problem.id ? last.result : submit.data;

  return (
    <section
      ref={question}
      tabIndex={-1}
      aria-label="Topic practice"
      className="space-y-4"
      data-exercise-container=""
    >
      <Markdown>{problem.exercise.prompt}</Markdown>
      <ExerciseForm
        exercise={problem.exercise}
        onSubmit={(answer, durationMs) => submit.mutate({ answer, durationMs })}
        loading={submit.isPending}
        autoFocus={false}
        locked={Boolean(result)}
        submittedAnswer={last?.id === problem.id ? last.result.yourAnswer : undefined}
        answerOptions={last?.id === problem.id ? last.result.answerOptions : undefined}
        primaryAction={
          result ? { label: 'Another question', onClick: onNext, loading: loadingNext } : undefined
        }
      />
      {result && (
        <FeedbackPanel
          result={{ ...result }}
          hideAnswerLines={['mc', 'debug', 'explain'].includes(problem.exercise.type)}
        />
      )}
      {submit.error && (
        <p role="alert" className="text-sm text-destructive">
          {submit.error.message}
        </p>
      )}
    </section>
  );
}
