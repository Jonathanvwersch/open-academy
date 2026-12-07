import { instantiateExercise, isTemplate } from '@open-academy/engine/internal/course/templates';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, expect, test } from 'vitest';
import { loadContentFixture } from '../../apps/api/tests/content-test-utils.js';
import { Markdown } from '../../apps/web/src/components/markdown.js';

export function testMarkdownCorpus(batches: number[]) {
  const corpusBatchCount = 10;
  let authoredSamples: Array<{ id: string; md: string }> = [];

  beforeAll(async () => {
    const content = await loadContentFixture();
    const samples = [
      ...content.lessons.flatMap((lesson) => [
        ...lesson.blocks.flatMap((block) =>
          'md' in block && block.md ? [{ id: `${lesson.concept} lesson`, md: block.md }] : [],
        ),
        ...(lesson.knowledge_points ?? []).flatMap((point) => [
          { id: `${point.id} title`, md: point.title },
          { id: `${point.id} explain`, md: point.explain },
          { id: `${point.id} worked`, md: point.worked },
        ]),
      ]),
      ...content.exercises.flatMap((exercise) => {
        const prompts = [{ id: exercise.id, md: exercise.prompt }];
        if (!isTemplate(exercise)) return prompts;
        return [
          ...prompts,
          ...Array.from({ length: 5 }, (_, seed) => {
            const instance = instantiateExercise(exercise, seed).exercise;
            if (instance.type !== 'numeric' || !('answer' in instance)) {
              throw new Error(
                `Template ${exercise.id} did not produce a concrete numeric exercise`,
              );
            }
            return [
              { id: `${exercise.id} seed ${seed} prompt`, md: instance.prompt },
              ...instance.hints.map((md, index) => ({
                id: `${exercise.id} seed ${seed} hint ${index + 1}`,
                md,
              })),
              { id: `${exercise.id} seed ${seed} solution`, md: instance.solution },
              ...(instance.misconceptions ?? []).map((item, index) => ({
                id: `${exercise.id} seed ${seed} misconception ${index + 1}`,
                md: item.feedback,
              })),
              ...(instance.common_wrong ?? []).map((item, index) => ({
                id: `${exercise.id} seed ${seed} common wrong ${index + 1}`,
                md: item.feedback,
              })),
            ];
          }).flat(),
        ];
      }),
    ];
    // Identical Markdown always produces the same markup. Check each input once.
    authoredSamples = [...new Map(samples.map((sample) => [sample.md, sample])).values()];
    expect(authoredSamples.length).toBeGreaterThan(0);
  }, 30_000);

  // Round-robin batches retain every sample while spreading expensive math across bounded tests.
  test.each(batches)(
    'authored lesson Markdown and exercise prompts render without errors (batch %i)',
    (batch) => {
      for (let index = batch; index < authoredSamples.length; index += corpusBatchCount) {
        const sample = authoredSamples[index];
        if (!sample) throw new Error(`Missing authored Markdown sample ${index}`);
        const html = renderToStaticMarkup(createElement(Markdown, null, sample.md));
        if (html.includes('katex-error') || html.includes('|---|')) {
          throw new Error(`Markdown did not render cleanly: ${sample.id}`);
        }
      }
    },
    20_000,
  );
}
