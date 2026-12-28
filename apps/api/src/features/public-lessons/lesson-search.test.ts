import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { unknownPublicCourseMessage } from '../../content/messages.js';
import {
  type PublicLesson,
  publicLessonRows,
  resolveCourseId,
  searchLessons,
} from './lesson-search.js';

const catalog = publicLessonRows(await loadContent());

function ids(query: string) {
  return new Set(searchLessons(catalog, query).matches.map((lesson) => lesson.lessonId));
}

test('lesson search matches words, plurals, spelling, and curated synonyms', () => {
  expect(unknownPublicCourseMessage).toBe(
    'Unknown public course. Use list_courses to find a course ID.',
  );
  expect(resolveCourseId([{ id: 'deep-learning' }], 'Deep-Learning')).toBe('deep-learning');
  for (const [query, lessonId] of [
    ['KV cache', 'kv-cache'],
    ['KV-cache', 'kv-cache'],
    ['Bayesian', 'bayes-rule'],
    ['FlashAttention', 'fast-attention'],
    ['flash attention', 'fast-attention'],
    ['vLLM', 'llm-serving'],
    ['linear algebra', 'vectors'],
    ['transformers', 'attention'],
    ['neural network', 'perceptron'],
    ['deep learning', 'perceptron'],
    ['reinforcement learning', 'mdp'],
    ['regularisation', 'regularization'],
    ['normalisation', 'weight-init-normalization'],
    ['CNN', 'convolutions'],
    ['RAG', 'retrieval-augmented-generation'],
    ['MoE', 'mixture-of-experts'],
    ['ml-foundations', 'what-is-ml'],
    ['llm-inference', 'kv-cache'],
  ] as const) {
    expect(ids(query).has(lessonId), query).toBe(true);
  }
  const mlLessons = catalog.filter((row) => row.courseId === 'ml-foundations');
  const mlSearch = searchLessons(catalog, 'ml-foundations');
  expect(mlSearch.matches.map((row) => row.lessonId)).toEqual(mlLessons.map((row) => row.lessonId));

  const wrongCourse = searchLessons(mlLessons, 'linear algebra', {
    allRows: catalog,
    courseId: 'ml-foundations',
  });
  expect(wrongCourse.matches).toEqual([]);
  expect(wrongCourse.hint).toContain('maths-for-ml');
  expect(wrongCourse.hint).not.toMatch(/[:—]/);
});

test('lesson search ignores interior substrings and explains an empty result', () => {
  expect(ids('Rust').has('trust-regions')).toBe(false);
  expect(ids('LoRA').has('exploration')).toBe(false);
  expect(ids('LoRA').has('lora')).toBe(true);
  expect(ids('PPO').has('svm')).toBe(false);
  expect(ids('PPO').has('ppo')).toBe(true);
  expect(ids('LLM').has('value-functions')).toBe(false);
  expect(ids('LLM').has('llm-serving')).toBe(true);

  const missing = searchLessons(catalog, 'underwater basket weaving');
  expect(missing.matches).toEqual([]);
  expect(missing.hint).toMatch(/10-minute Socratic session/);
  expect(missing.hint).toMatch(/custom course/);
  expect(missing.hint).not.toMatch(/Close matches/);
  expect(missing.hint).not.toMatch(/sign_up/);
  const guestMissing = searchLessons(catalog, 'underwater basket weaving', undefined, true);
  expect(guestMissing.hint).toMatch(/sign_up/);
  expect(guestMissing.hint).toMatch(/10-minute Socratic session/);
  expect(guestMissing.hint).toMatch(/custom course/);
  expect(guestMissing.hint).not.toMatch(/[:—]/);

  expect(ids('attention mechanism').has('attention')).toBe(true);
  expect(ids('attention mechanism').has('fast-attention')).toBe(true);
  for (const query of ['optimiser', 'optimisers', 'optimizer', 'optimizers']) {
    expect(ids(query).has('momentum-adam'), query).toBe(true);
    expect(ids(query).has('gradient-descent'), query).toBe(true);
    expect(ids(query).has('convex-optimization'), query).toBe(true);
  }
  for (const query of ['atention', 'bayseian']) {
    const result = searchLessons(catalog, query);
    expect(result.matches, query).toEqual([]);
    expect(result.hint, query).toMatch(/Close matches/);
  }
  expect(searchLessons(catalog, 'atention').hint).toMatch(/[Aa]ttention/);
  expect(searchLessons(catalog, 'bayseian').hint).toMatch(/[Bb]ayes/);

  expect(ids('algebr').has('vectors')).toBe(true);
  const typo = searchLessons(catalog, 'algeba');
  expect(typo.matches).toEqual([]);
  expect(typo.hint).toMatch(/Close matches include.*Linear algebra/);
  expect(typo.hint).toMatch(/10-minute Socratic session/);
});

test('search normalization stays on word boundaries for a small catalog', () => {
  const rows: PublicLesson[] = [
    lesson('trust-regions', 'Trust regions and KL limits (TRPO)', 'How a policy step stays local.'),
    lesson('exploration', 'Exploration vs exploitation', 'Try uncertain actions.'),
    lesson('svm', 'Support vector machines', 'A maximum-margin boundary.'),
    lesson('value-functions', 'Value functions and Bellman equations', 'Bellman backups.'),
    lesson('self-attention', 'Attention', 'Each token uses self-attention over the sequence.'),
  ];
  expect(searchLessons(rows, 'Rust').matches).toEqual([]);
  expect(searchLessons(rows, 'LoRA').matches).toEqual([]);
  expect(searchLessons(rows, 'PPO').matches).toEqual([]);
  expect(searchLessons(rows, 'LLM').matches).toEqual([]);
  expect(searchLessons(rows, 'self-attention').matches.map((row) => row.lessonId)).toEqual([
    'self-attention',
  ]);
  expect(searchLessons(rows, 'KV_cache').matches).toEqual([]);
  const hinted = searchLessons(rows, 'trusst');
  expect(hinted.matches).toEqual([]);
  expect(hinted.hint).toContain('trust-regions');
  expect(hinted.hint).toContain('Sample unit');
});

function lesson(lessonId: string, title: string, description: string): PublicLesson {
  return {
    courseId: 'sample',
    courseTitle: 'Sample course',
    unit: 'Sample unit',
    lessonId,
    title,
    description,
  };
}

test('empty study search gives callable tutoring and authoring steps for an unpublished topic', () => {
  const { matches, hint } = searchLessons(catalog, 'Swahili');
  expect(matches).toEqual([]);
  expect(hint).toContain(
    'read_tutoring_memory with topic “Swahili”, then read_skill_map with topic “Swahili”',
  );
  expect(hint).toContain('read_course_authoring_guide with no arguments');
  expect(hint).toContain('save_course_draft with title “Swahili” and files');
  expect(hint).not.toMatch(/[:—]|study_topic/);
});

test('AI queries cover all three domains while narrower queries stay focused', () => {
  for (const query of ['AI', 'artificial intelligence', 'AI engineering']) {
    expect([...ids(query)], query).toEqual(
      expect.arrayContaining(['what-is-ml', 'perceptron', 'kv-cache']),
    );
  }
  expect(ids('DL')).toContain('perceptron');
  expect(ids('ML')).toContain('what-is-ml');
  expect(ids('large language models')).toContain('kv-cache');
  expect(ids('LLM')).not.toContain('perceptron');
  expect(searchLessons([lesson('trains', 'Air travel', 'Rail routes')], 'ai').matches).toEqual([]);
});

test('Python guidance applies only when training loops are the sole match', () => {
  const result = searchLessons(catalog, 'Python');
  expect(result.matches.map((row) => row.lessonId)).toEqual(['pytorch-basics']);
  expect(result.hint).toMatch(/beginner Python.*Socratic session/);
  expect(result.hint).not.toMatch(/[:—]/);
  expect(
    searchLessons([...catalog, lesson('variables', 'Python variables', '')], 'python').hint,
  ).toBeUndefined();
  expect(searchLessons(catalog, 'pytorch-basics').hint).toBeUndefined();
});

test('capped synonym expansion still requires every trailing query token', () => {
  const partial = lesson('partial', 'LLM attention optimizer', '');
  const complete = lesson('complete', 'LLM attention Adam Python', '');
  expect(searchLessons([partial, complete], 'LLM attention optimizer Python').matches).toEqual([
    complete,
  ]);
});
