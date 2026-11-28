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
  explainReviewSelection,
  multistepIdOf,
  planSession,
  replan,
  type SchedulerState,
} from './scheduler.js';

const fixtureDirectory = fileURLToPath(
  new URL('../../../../tests/fixtures/content', import.meta.url),
);

type ConceptsDocument = {
  domain: string;
  concepts: Array<Record<string, unknown> & { id: string; supplemental?: true }>;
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
      dueAt: '2026-01-01T00:00:00.000Z',
      fsrs: {
        ...createEmptyCard(now),
        state: State.Review,
        due: new Date('2026-01-01T00:00:00.000Z'),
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
