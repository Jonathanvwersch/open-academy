import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import type {
  StudyMemory,
  TutoringMemoryPayload,
  TutoringMemoryRequest,
  TutoringMemoryUpdate,
} from '../api/tutoring-memory.js';
import { loadContentFromDirectory } from '../course/load.js';
import { memoryStore } from '../store/memory-store.js';
import { createEngine } from './create-engine.js';

const content = loadContentFromDirectory(
  fileURLToPath(new URL('../../../../content', import.meta.url)),
);
const now = '2026-12-06T05:15:00Z';
function fixture() {
  const id = 'memory-learner';
  const store = memoryStore({
    settings: new Map([
      [
        id,
        {
          timeZone: 'America/Los_Angeles',
          startDate: '2026-12-05',
          activeCourseId: null,
          studySetInitializedAt: null,
          prefs: { quizTimeMultiplier: 2 },
        },
      ],
    ]),
  });
  let clock = new Date(now);
  const learner = createEngine({ content: () => content, store }).learner({
    id,
    timeZone: 'America/Los_Angeles',
    now: () => clock,
    random: () => 0.5,
  });
  return {
    write: (body: TutoringMemoryUpdate) => learner.updateTutoringMemory({ body }),
    read: async (query: TutoringMemoryRequest = {}) => {
      const result = await learner.tutoringMemory({ query });
      expect(result.status).toBe(200);
      return result.body as TutoringMemoryPayload;
    },
    setClock: (value: string) => {
      clock = new Date(value);
    },
  };
}

test('temporary tutoring instructions overlay individual fields and expire independently', async () => {
  const { read, write, setClock } = fixture();
  await write({
    action: 'set_preferences',
    preferences: { hintStyle: 'one_nudge', teachingNotes: 'Use geometric examples.' },
  });
  await write({
    action: 'set_override',
    until: 'tonight',
    preferences: { hintStyle: 'worked_steps' },
  });
  await write({
    action: 'set_override',
    until: '2026-12-06T06:00:00Z',
    preferences: { teachingNotes: 'Use a numerical example for tonight’s homework.' },
  });
  expect((await read()).effectivePreferences).toEqual({
    hintStyle: 'worked_steps',
    teachingNotes: 'Use a numerical example for tonight’s homework.',
  });
  setClock('2026-12-06T06:00:00Z');
  expect((await read()).effectivePreferences).toEqual({
    hintStyle: 'worked_steps',
    teachingNotes: 'Use geometric examples.',
  });
  setClock('2026-12-06T08:00:00Z');
  const expired = await read();
  expect(expired.effectivePreferences).toEqual(expired.preferences);
  expect(expired.overrides).toEqual([]);
  expect(
    (
      await write({
        action: 'set_override',
        preferences: { hintStyle: 'worked_steps' },
        until: 'session',
      })
    ).status,
  ).toBe(400);
});

test('page cursors include every note once for identical timestamps and continue after deletion', async () => {
  const { read, write } = fixture();
  for (let i = 0; i < 16; i++) {
    await write({
      action: 'save_memory',
      memory: { kind: 'misconception', topic: 'Slopes', summary: `Error ${i}` },
    });
  }
  const first = await read({ topic: 'Slopes' });
  expect((await read({ query: 'Error 11' })).memories).toMatchObject([{ summary: 'Error 11' }]);
  const last = first.memories.at(-1);
  expect(first.memories).toHaveLength(12);
  expect(first.nextCursor).toBeTruthy();
  if (!last || !first.nextCursor) throw new Error('Missing first memory page');
  await write({ action: 'forget_memory', id: last.id });
  const second = await read({ topic: 'Slopes', cursor: first.nextCursor });
  expect(second.memories).toHaveLength(4);
  expect(second.nextCursor).toBe(null);
  expect(new Set([...first.memories, ...second.memories].map((row) => row.id)).size).toBe(16);
});

test('retrying a save is idempotent and a stale editor cannot overwrite a later correction', async () => {
  const { write, read } = fixture();
  const creationId = crypto.randomUUID();
  const memory = {
    kind: 'approach',
    approach: 'analogy',
    topic: 'Slopes',
    summary: 'A hill helped.',
  } as const;
  const first = await write({ action: 'save_memory', creationId, memory });
  const { memory: initial } = first.body as { memory: StudyMemory };
  expect(first.status).toBe(201);
  expect((await write({ action: 'save_memory', creationId, memory })).body).toEqual(first.body);
  const edit = {
    action: 'save_memory',
    id: initial.id,
    expectedUpdatedAt: initial.updatedAt,
    memory: { ...memory, summary: 'Two hills helped.' },
  } as const;
  const corrected = await write(edit);
  expect(corrected.status).toBe(200);
  expect(await write(edit)).toEqual(corrected);
  expect((await write({ ...edit, memory: { ...memory, summary: 'Old draft.' } })).status).toBe(409);
  expect((await write({ action: 'save_memory', creationId, memory })).status).toBe(409);
  expect((await read()).memories).toMatchObject([{ summary: 'Two hills helped.' }]);
});

test('feedback can be retried and a stale rating cannot change the edited note', async () => {
  const { read, write } = fixture();
  const id = crypto.randomUUID();
  const diagram = {
    kind: 'approach',
    topic: 'Vectors',
    approach: 'visual_explanation',
    summary: 'We drew two vectors.',
  } as const;
  await write({ action: 'save_memory', creationId: id, memory: diagram });
  const [original] = (await read({ id })).memories;
  const rating = {
    action: 'rate_memory',
    id,
    expectedUpdatedAt: original.updatedAt,
    feedback: 'helpful',
  } as const;
  const rated = await write(rating);
  expect(rated.status).toBe(200);
  expect(await write(rating)).toEqual(rated);

  const example = {
    ...diagram,
    approach: 'worked_example',
    summary: 'We calculated a dot product.',
  } as const;
  const [beforeEdit] = (await read({ id })).memories;
  await write({
    action: 'save_memory',
    id,
    expectedUpdatedAt: beforeEdit.updatedAt,
    memory: example,
  });
  expect((await write(rating)).status).toBe(409);
  const [edited] = (await read({ id })).memories;
  expect(edited).toMatchObject({ approach: 'worked_example', feedback: null });
  expect((await write({ ...rating, expectedUpdatedAt: edited.updatedAt })).status).toBe(200);
});

test('course recall includes unscoped notes and excludes matching words from a different course', async () => {
  const { write, read } = fixture();
  const [course, other] = (await content).courses;
  for (const courseId of [course.id, other.id, undefined]) {
    expect(
      (
        await write({
          action: 'save_memory',
          memory: {
            kind: 'misconception',
            topic: 'Vectors',
            summary: 'We compared two arrows.',
            courseId,
          },
        })
      ).status,
    ).toBe(201);
  }
  const found = await read({ courseId: course.id, query: 'two arrows' });
  expect(found.memories).toHaveLength(2);
  expect(new Set(found.memories.map((row) => row.courseId))).toEqual(
    new Set([course.id, undefined]),
  );
});
