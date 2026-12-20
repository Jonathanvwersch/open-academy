import { expect, test } from 'vitest';
import { memoryStore } from '../store/memory-store.js';
import { saveSkillDiagnostic } from './commands.js';

const now = new Date('2026-12-20T12:00:00Z');

const skills = [
  { id: 'next-token-distribution', label: 'Next token distribution' },
  { id: 'logits-softmax', label: 'Logits and softmax' },
  { id: 'attention-context', label: 'Attention context' },
  { id: 'sampling', label: 'Sampling' },
  { id: 'temperature', label: 'Temperature' },
  { id: 'context-window', label: 'Context window' },
  { id: 'tokenization', label: 'Tokenization' },
];

const topic = 'How a language model predicts the next word';

function probe(
  skillIds: string[],
  demonstrates: 1 | 2 | 3 | 4 | 5,
  result: 'correct' | 'incorrect' | 'unknown',
) {
  return { skillIds, demonstrates, result, help: 'none' as const };
}

async function save(probes: ReturnType<typeof probe>[], diagnosticId?: string) {
  return saveSkillDiagnostic(memoryStore(), 'learner', now, {
    topic,
    skills,
    probes,
    ...(diagnosticId ? { diagnosticId } : {}),
  });
}

test('a new sub-skill can start at demonstrates 1 after another sub-skill was probed at 2', async () => {
  const store = memoryStore();
  const first = await saveSkillDiagnostic(store, 'learner', now, {
    topic,
    skills,
    probes: [probe(['next-token-distribution'], 2, 'correct')],
  });
  expect(first.complete).toBe(false);

  const second = await saveSkillDiagnostic(store, 'learner', now, {
    topic,
    diagnosticId: first.diagnosticId,
    probes: [
      probe(['next-token-distribution'], 2, 'correct'),
      probe(['logits-softmax'], 2, 'correct'),
    ],
  });
  expect(second.complete).toBe(false);

  const third = await saveSkillDiagnostic(store, 'learner', now, {
    topic,
    diagnosticId: first.diagnosticId,
    probes: [
      probe(['next-token-distribution'], 2, 'correct'),
      probe(['logits-softmax'], 2, 'correct'),
      probe(['attention-context'], 1, 'correct'),
    ],
  });
  expect(third.questionsAsked).toBe(3);
  expect(third.complete).toBe(false);
  expect(third.skills.find((skill) => skill.id === 'attention-context')?.level).toBe(1);
});

test('the same sub-skill can step down after an incorrect or unknown answer', async () => {
  const afterMiss = await save([
    probe(['next-token-distribution'], 2, 'correct'),
    probe(['attention-context'], 4, 'incorrect'),
    probe(['attention-context'], 2, 'correct'),
  ]);
  expect(afterMiss.questionsAsked).toBe(3);
  expect(afterMiss.skills.find((skill) => skill.id === 'attention-context')?.level).toBe(2);

  const afterUnknown = await save([
    probe(['logits-softmax'], 2, 'correct'),
    probe(['sampling'], 3, 'unknown'),
    probe(['sampling'], 1, 'correct'),
  ]);
  expect(afterUnknown.questionsAsked).toBe(3);
  expect(afterUnknown.skills.find((skill) => skill.id === 'sampling')?.level).toBe(1);
});

test('the first diagnostic question still has to start at demonstrates 1 or 2', async () => {
  await expect(save([probe(['next-token-distribution'], 3, 'correct')])).rejects.toThrow(
    /Start the diagnostic with an easy question at demonstrates 1 or 2/,
  );
  await expect(save([probe(['logits-softmax'], 5, 'incorrect')])).rejects.toThrow(
    /Start the diagnostic with an easy question at demonstrates 1 or 2/,
  );
  const started = await save([probe(['attention-context'], 1, 'unknown')]);
  expect(started.questionsAsked).toBe(1);
});

test('an easier question is rejected when every named sub-skill already had a correct harder answer', async () => {
  await expect(
    save([
      probe(['next-token-distribution'], 2, 'correct'),
      probe(['next-token-distribution'], 4, 'correct'),
      probe(['next-token-distribution'], 2, 'correct'),
    ]),
  ).rejects.toThrow(/goes backward/);

  await expect(
    save([
      probe(['logits-softmax'], 2, 'correct'),
      probe(['attention-context'], 4, 'correct'),
      probe(['logits-softmax', 'attention-context'], 1, 'correct'),
    ]),
  ).rejects.toThrow(/goes backward/);
});

test('an easier mixed probe is kept when one named sub-skill has not already succeeded higher', async () => {
  const saved = await save([
    probe(['next-token-distribution'], 2, 'correct'),
    probe(['logits-softmax'], 4, 'correct'),
    probe(['logits-softmax', 'attention-context'], 1, 'correct'),
  ]);
  expect(saved.questionsAsked).toBe(3);
  expect(saved.skills.find((skill) => skill.id === 'attention-context')?.level).toBe(1);
});
