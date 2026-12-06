import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEmptyCard, State } from 'ts-fsrs';
import { beforeAll, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import { parseCourses } from '../course/load.js';
import type { ContentIndex } from '../course/types.js';
import { initialMastery } from '../memory/types.js';
import {
  buildRemedialReviewActivityForConcept,
  buildReviewActivityForConcept,
} from './review-candidates.js';
import { explainReviewSelection, planSession, replan } from './scheduler.js';
import type { SchedulerState } from './types.js';
import { multistepIdOf } from './weekday-multisteps.js';

const fixtureDirectory = fileURLToPath(
  new URL('../../../../tests/fixtures/content', import.meta.url),
);

type ConceptsDocument = {
  domain: string;
  concepts: Array<Record<string, unknown> & { id: string; supplemental?: true }>;
};

type FixtureMultistep = {
  id: string;
  title: string;
  parts: Array<{
    concept: string;
    exercise: Record<string, unknown> & { id: string; est_minutes: number };
  }>;
};

let fixtureFiles: Record<string, string>;

async function readYamlFiles(directory: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      Object.assign(files, await readYamlFiles(path));
    } else if (entry.isFile() && /\.(yaml|yml)$/.test(entry.name)) {
      files[relative(fixtureDirectory, path).split(sep).join('/')] = await readFile(path, 'utf8');
    }
  }
  return files;
}

beforeAll(async () => {
  fixtureFiles = await readYamlFiles(fixtureDirectory);
});

it('extracts a multistep id from an unknown reason', () => {
  expect(multistepIdOf({ multistepId: 'fixture-gradient-path' })).toBe('fixture-gradient-path');
  expect(multistepIdOf({ multistepId: 1 })).toBeUndefined();
  expect(multistepIdOf(null)).toBeUndefined();
});

function contentWithSupplemental(supplementalIds: ReadonlySet<string>): ContentIndex {
  const conceptFile = 'concepts/ml.yaml';
  const document = parse(fixtureFiles[conceptFile] ?? '') as ConceptsDocument;
  for (const conceptId of supplementalIds) {
    const concept = document.concepts.find(({ id }) => id === conceptId);
    if (!concept) throw new Error(`Missing supplemental concept ${conceptId}`);
    concept.supplemental = true;
  }
  return parseCourses({ ...fixtureFiles, [conceptFile]: stringify(document) }, { validate: true });
}

function schedulerState(content: ContentIndex, newConceptIds: ReadonlySet<string>): SchedulerState {
  return {
    activeCourseId: 'fixture-course',
    studyCourseIds: ['fixture-course'],
    recentLearnMinutesByConcept: {},
    mastery: content.concepts.flatMap((concept) =>
      newConceptIds.has(concept.id)
        ? []
        : concept.dimensions.map((dimension) => ({
            ...initialMastery(concept.id, dimension),
            state: 'retained' as const,
          })),
    ),
    cards: [],
    reviewedTodayConceptIds: [],
    recentAttempts: [],
    exerciseLastSeen: new Map(),
    remediationFlags: [],
    projectProgress: [],
    completedPaperIds: [],
    startDate: '2026-01-01',
  };
}

function plannedLearnConcepts(content: ContentIndex, state: SchedulerState): string[] {
  return planSession(state, content, new Date('2026-01-01T12:00:00.000Z'), 300)
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId ?? '');
}

function multistepState(content: ContentIndex, dueConceptIds: string[]): SchedulerState {
  const state = schedulerState(content, new Set());
  const now = new Date('2026-01-01T12:00:00.000Z');
  return {
    ...state,
    cards: dueConceptIds.map((conceptId) => ({
      conceptId,
      dimension:
        content.multisteps
          .flatMap(({ parts }) => parts)
          .find(({ concept }) => concept === conceptId)?.exercise.dimension ?? 'math',
      dueAt: now.toISOString(),
      fsrs: {
        ...createEmptyCard(now),
        state: State.Review,
        due: now,
      },
    })),
  };
}

function plannedMultisteps(content: ContentIndex, state: SchedulerState) {
  return planSession(state, content, new Date('2026-01-01T12:00:00.000Z'), 300).activities.filter(
    (activity) => activity.kind === 'multistep',
  );
}

it('selects core topics before an earlier supplemental topic while preserving core order', () => {
  const supplemental = contentWithSupplemental(new Set(['supervised-learning']));
  expect(supplemental.conceptsById.get('supervised-learning')).toMatchObject({
    supplemental: true,
    status: 'authored',
  });
  expect(supplemental.lessonsByConcept.has('supervised-learning')).toBe(true);
  const state = schedulerState(supplemental, new Set(['supervised-learning', 'linear-models']));

  expect(plannedLearnConcepts(supplemental, state)).toEqual([
    'linear-models',
    'supervised-learning',
  ]);
});

it('preserves outline order among supplemental topics when no core topic is available', () => {
  const supplemental = contentWithSupplemental(
    new Set(['supervised-learning', 'gradient-descent']),
  );
  const state = schedulerState(supplemental, new Set(['supervised-learning', 'gradient-descent']));

  expect(plannedLearnConcepts(supplemental, state)).toEqual([
    'supervised-learning',
    'gradient-descent',
  ]);
});

it('plans a multistep only for complete part concepts with two due topics', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topicIds = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const dueState = multistepState(content, topicIds);
  const [activity] = plannedMultisteps(content, dueState);
  expect(plannedMultisteps(content, { ...dueState, reviewsPaused: true })).toHaveLength(0);

  expect(activity).toMatchObject({
    kind: 'multistep',
    exerciseIds: multistep.parts.map(({ exercise }) => exercise.id),
    plannedMinutes:
      multistep.parts.reduce((total, { exercise }) => total + exercise.est_minutes, 0) + 2,
  });
  const oneDueTopic = multistepState(content, topicIds.slice(0, 1));
  expect(plannedMultisteps(content, oneDueTopic)).toHaveLength(0);

  const incomplete = {
    ...dueState,
    mastery: dueState.mastery.map((record) =>
      record.conceptId === topicIds[0] ? { ...record, state: 'not_assessed' as const } : record,
    ),
  };
  expect(plannedMultisteps(content, incomplete)).toHaveLength(0);
});

it('rounds the full multistep duration up to a whole minute', () => {
  const path = 'multisteps/fixture-gradient-path.yaml';
  const document = parse(fixtureFiles[path] ?? '') as FixtureMultistep;
  const firstPart = document.parts[0];
  if (!firstPart) throw new Error('Fixture multistep has no parts');
  firstPart.exercise.est_minutes = 2.5;
  const content = parseCourses(
    { ...fixtureFiles, [path]: stringify(document) },
    { validate: true },
  );
  const topics = [...new Set(document.parts.map(({ concept }) => concept))];
  const [activity] = plannedMultisteps(content, multistepState(content, topics));

  expect(activity?.plannedMinutes).toBe(
    Math.ceil(document.parts.reduce((total, { exercise }) => total + exercise.est_minutes, 0) + 2),
  );
});

it('counts only due cards whose concept and dimension are tested by a multistep part', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topics = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const state = multistepState(content, topics);

  const mismatchedDimensions = {
    ...state,
    cards: state.cards.map((card, index) =>
      index === 0 ? card : { ...card, dimension: 'conceptual' as const },
    ),
  };

  expect(plannedMultisteps(content, mismatchedDimensions)).toHaveLength(0);
});

it('trims a due review to dimensions not tested by a selected multistep', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topics = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const baseState = multistepState(content, topics);
  const derivativesMathCard = baseState.cards.find(({ conceptId }) => conceptId === 'derivatives');
  if (!derivativesMathCard) throw new Error('No due derivatives card');
  const state = {
    ...baseState,
    cards: [...baseState.cards, { ...derivativesMathCard, dimension: 'conceptual' as const }],
  };
  const now = new Date('2026-01-01T12:00:00.000Z');
  const plan = planSession(state, content, now, 300);
  const review = plan.activities.find(
    (activity) =>
      activity.kind === 'review' &&
      activity.exerciseIds.some((id) => {
        const exercise = content.exercisesById.get(id);
        return exercise?.concept === 'derivatives' && exercise.dimension === 'conceptual';
      }),
  );
  const fullReview = buildReviewActivityForConcept(
    state,
    content,
    now,
    'derivatives',
    state.cards.filter((card) => card.conceptId === 'derivatives'),
  );

  expect(plan.activities.some((activity) => activity.kind === 'multistep')).toBe(true);
  expect(review).toBeDefined();
  expect(fullReview).toBeDefined();
  if (review?.kind !== 'review' || fullReview?.kind !== 'review') {
    throw new Error('Expected reviews for both due derivatives dimensions');
  }
  expect(
    review.exerciseIds.every((id) => content.exercisesById.get(id)?.dimension === 'conceptual'),
  ).toBe(true);
  expect(
    fullReview.exerciseIds.some((id) => content.exercisesById.get(id)?.dimension === 'math'),
  ).toBe(true);
  expect(
    fullReview.exerciseIds.some((id) => content.exercisesById.get(id)?.dimension === 'conceptual'),
  ).toBe(true);
  expect(review.plannedMinutes).toBe(
    Math.ceil(
      fullReview.plannedMinutes * (review.exerciseIds.length / fullReview.exerciseIds.length),
    ),
  );
});

it('ranks a trimmed review by the urgency of its remaining card', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topics = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const baseState = multistepState(content, topics);
  const now = new Date('2026-01-01T12:00:00.000Z');
  const nowIso = now.toISOString();
  const derivativesMathCard = baseState.cards.find(({ conceptId }) => conceptId === 'derivatives');
  if (!derivativesMathCard) throw new Error('No due derivatives card');
  const state = {
    ...baseState,
    cards: [
      ...baseState.cards.map((card) =>
        card.conceptId === 'derivatives'
          ? {
              ...card,
              dueAt: '2025-12-20T12:00:00.000Z',
              retrievability: 0.01,
            }
          : card,
      ),
      {
        ...derivativesMathCard,
        dimension: 'conceptual' as const,
        dueAt: nowIso,
        retrievability: 0.99,
      },
      {
        ...derivativesMathCard,
        conceptId: 'linear-models',
        dueAt: nowIso,
        retrievability: 0.2,
      },
    ],
  };
  const plan = planSession(state, content, now, 300);
  const review = plan.activities.find((activity) => activity.kind === 'review');
  const topicOrder = review?.reason.topicIds ?? [];

  expect(plan.activities.some((activity) => activity.kind === 'multistep')).toBe(true);
  expect(topicOrder).toContain('linear-models');
  expect(topicOrder).toContain('derivatives');
  expect(topicOrder.indexOf('linear-models')).toBeLessThan(topicOrder.indexOf('derivatives'));
});

it('preserves a not-due remediation review and skips an overlapping multistep', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topics = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const now = new Date('2026-01-01T12:00:00.000Z');
  const futureDueAt = new Date('2026-01-03T12:00:00.000Z').toISOString();
  const baseState = multistepState(content, topics);
  const state = {
    ...baseState,
    cards: baseState.cards.map((card) =>
      card.conceptId === 'derivatives' ? { ...card, dueAt: futureDueAt } : card,
    ),
    remediationFlags: [{ conceptId: 'linear-models', targetPrereqId: 'derivatives' }],
  };
  const remediationReview = buildRemedialReviewActivityForConcept(
    state,
    content,
    now,
    'derivatives',
  );
  const plan = planSession(state, content, now, 300);
  const plannedRemediationReview = plan.activities.find(
    (activity) =>
      activity.kind === 'review' &&
      remediationReview?.exerciseIds.some((id) => activity.exerciseIds.includes(id)),
  );

  expect(state.cards.find((card) => card.conceptId === 'derivatives')?.dueAt).toBe(futureDueAt);
  expect(remediationReview).toBeDefined();
  expect(plan.activities.filter((activity) => activity.kind === 'multistep')).toHaveLength(0);
  expect(plannedRemediationReview?.exerciseIds).toEqual(
    expect.arrayContaining(remediationReview?.exerciseIds ?? []),
  );
});

it('counts multistep minutes against the same review cap as ordinary reviews', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topics = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const baseState = multistepState(content, topics);
  const derivativesMathCard = baseState.cards.find(({ conceptId }) => conceptId === 'derivatives');
  if (!derivativesMathCard) throw new Error('No due derivatives card');
  const state = {
    ...baseState,
    cards: [...baseState.cards, { ...derivativesMathCard, dimension: 'conceptual' as const }],
  };
  const now = new Date('2026-01-01T12:00:00.000Z');
  const budget = 30;
  const generousPlan = planSession(state, content, now, 300);
  const generousReview = generousPlan.activities.find(
    (activity) =>
      activity.kind === 'review' && activity.exerciseIds.includes('derivatives-explain'),
  );
  const constrainedPlan = planSession(state, content, now, budget);
  const reviewMinutes = constrainedPlan.activities
    .filter((activity) => activity.kind === 'review' || activity.kind === 'multistep')
    .reduce((total, activity) => total + activity.plannedMinutes, 0);

  expect(generousReview).toBeDefined();
  expect(
    constrainedPlan.activities.filter((activity) => activity.kind === 'multistep'),
  ).toHaveLength(1);
  expect(
    constrainedPlan.activities.some(
      (activity) =>
        activity.kind === 'review' && activity.exerciseIds.includes('derivatives-explain'),
    ),
  ).toBe(false);
  expect(reviewMinutes).toBeLessThanOrEqual(Math.floor(budget * 0.3));
});

it('tries a later eligible multistep when the first candidate exceeds the budget', () => {
  const path = 'multisteps/fixture-gradient-path.yaml';
  const longDocument = parse(fixtureFiles[path] ?? '') as FixtureMultistep;
  const shortDocument = parse(fixtureFiles[path] ?? '') as FixtureMultistep;
  longDocument.id = 'fixture-long-gradient-path';
  longDocument.title = 'Long gradient path';
  for (const part of longDocument.parts) {
    part.exercise.id = `long-${part.exercise.id}`;
    part.exercise.est_minutes = 20;
  }
  shortDocument.id = 'fixture-short-gradient-path';
  shortDocument.title = 'Short gradient path';
  for (const part of shortDocument.parts) {
    part.exercise.id = `short-${part.exercise.id}`;
  }
  const content = parseCourses(
    {
      ...fixtureFiles,
      [path]: stringify(longDocument),
      'multisteps/fixture-short-gradient-path.yaml': stringify(shortDocument),
    },
    { validate: true },
  );
  const topics = [...new Set(shortDocument.parts.map(({ concept }) => concept))];
  const plan = planSession(
    multistepState(content, topics),
    content,
    new Date('2026-01-01T12:00:00.000Z'),
    30,
  );
  const multisteps = plan.activities.filter((activity) => activity.kind === 'multistep');

  expect(multisteps).toHaveLength(1);
  expect(multistepIdOf(multisteps[0]?.reason)).toBe('fixture-short-gradient-path');
});

it('explains multistep review coverage by part concept and dimension', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topicIds = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const state = multistepState(content, topicIds);
  const explanations = explainReviewSelection(
    state,
    content,
    new Date('2026-01-01T12:00:00.000Z'),
    300,
  );

  for (const { concept, exercise } of multistep.parts) {
    expect(explanations.find(({ conceptId }) => conceptId === concept)).toMatchObject({
      result: 'selected',
      exerciseIds: expect.arrayContaining([exercise.id]),
      exerciseDimensions: expect.arrayContaining([exercise.dimension]),
    });
  }
});

it('accepts placed-out part concepts and suppresses a recently completed multistep', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topicIds = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const dueState = multistepState(content, topicIds);
  const placedOut = {
    ...dueState,
    mastery: dueState.mastery.map((record) =>
      topicIds.includes(record.conceptId)
        ? { ...record, state: 'assisted' as const, inferred: true }
        : record,
    ),
  };
  expect(plannedMultisteps(content, placedOut)).toHaveLength(1);
  expect(
    plannedMultisteps(content, {
      ...placedOut,
      multistepCompletions: [
        {
          multistepId: multistep.id,
          completedAt: new Date('2025-12-03T12:00:00.000Z'),
        },
      ],
    }),
  ).toHaveLength(0);
});

it('does not add a second multistep when replanning a session with one in progress', () => {
  const content = parseCourses(fixtureFiles, { validate: true });
  const multistep = content.multisteps[0];
  expect(multistep).toBeDefined();
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const topicIds = [...new Set(multistep.parts.map(({ concept }) => concept))];
  const state = multistepState(content, topicIds);
  const [existing] = plannedMultisteps(content, state);
  if (!existing) throw new Error('Fixture multistep was not planned');

  const plan = replan(state, content, new Date('2026-01-01T12:00:00.000Z'), 300, [
    { ...existing, status: 'in_progress' },
  ]);

  expect(plan.activities.filter((activity) => activity.kind === 'multistep')).toHaveLength(1);
});
