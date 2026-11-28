import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import { parseCourses } from '../course/load.js';
import type { ContentIndex } from '../course/types.js';
import { initialMastery } from '../memory/types.js';
import { planSession, type SchedulerState } from './scheduler.js';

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
