import { expect, it } from 'vitest';
import { newReviewCard } from '../memory/fsrs.js';
import { initialMastery } from '../memory/types.js';
import { activityRow, describeLearnerStoreContract, sessionRow } from './learner-store.contract.js';
import { memoryStore } from './memory-store.js';

const learnerId = 'learner';

describeLearnerStoreContract('memoryStore', async (options) => {
  const otherLearnerId = 'other';
  const activityId = options?.persistHintActivity ? 'activity-1' : 'activity';
  const settings = {
    activeCourseId: null,
    studySetInitializedAt: null,
    startDate: '',
    timeZone: 'Europe/London',
    prefs: {},
  };
  const store = memoryStore({
    schedulerProjections: options?.seedCourseProgress
      ? new Map([
          [
            learnerId,
            {
              projectProgress: [
                { projectId: 'z', status: 'in_progress' },
                { projectId: 'a', status: 'completed' },
              ],
              paperProgress: [
                { paperId: 'z', completedAt: null },
                { paperId: 'a', completedAt: new Date('2026-01-17T12:00:00Z') },
              ],
            },
          ],
        ])
      : undefined,
    projectSubmissions: options?.seedCourseProgress
      ? new Map([
          [
            learnerId,
            [
              {
                id: 'submission-z',
                userId: learnerId,
                projectId: 'z',
                results: { tests: [{ id: 'older', passed: false }] },
                passed: 0,
                total: 1,
                metrics: {},
                createdAt: new Date('2026-01-17T12:00:00Z'),
              },
              {
                id: 'submission-a',
                userId: learnerId,
                projectId: 'a',
                results: { tests: [{ id: 'newer', passed: true }] },
                passed: 1,
                total: 1,
                metrics: {},
                createdAt: new Date('2026-01-18T12:00:00Z'),
              },
            ],
          ],
        ])
      : undefined,
    settings: new Map([
      [learnerId, settings],
      [otherLearnerId, settings],
    ]),
    hints: new Map([
      [
        learnerId,
        [
          {
            exerciseId: 'vectors-q1',
            activityId,
            level: 5,
            createdAt: new Date('2026-01-17T12:00:01Z'),
          },
          {
            exerciseId: 'vectors-q1',
            activityId,
            level: 1,
            createdAt: new Date('2026-01-17T12:00:00Z'),
          },
        ],
      ],
      [
        otherLearnerId,
        [
          {
            exerciseId: 'vectors-q1',
            activityId,
            level: 5,
            createdAt: new Date('2026-01-19T12:00:00Z'),
          },
        ],
      ],
    ]),
  });
  if (options?.persistHintActivity) {
    const session = await store.insertSession(
      learnerId,
      sessionRow(new Date('2026-01-17T12:00:00Z')),
    );
    const [activity] = await store.insertActivities(learnerId, session.id, [activityRow(0)]);
    expect(activity.id).toBe(activityId);
  }
  return {
    store,
    learnerId,
    otherLearnerId,
    activityId,
    async addOpenFlag(conceptId, targetPrereqId) {
      store.addRemediationFlag(learnerId, { conceptId, targetPrereqId });
    },
    async resolveOpenFlag(id) {
      store.resolveRemediationFlag(learnerId, id);
    },
  };
});

it('preserves seeded paper completion when saving detailed progress', async () => {
  const completedAt = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore({
    schedulerProjections: new Map([
      [learnerId, { paperProgress: [{ paperId: 'paper', completedAt }] }],
    ]),
  });
  const saved = await store.savePaperProgress(learnerId, {
    paperId: 'paper',
    lastPage: 2,
    updatedAt: new Date('2026-01-18T12:00:00Z'),
  });

  expect(saved).toMatchObject({ lastPage: 2, completedAt });
  expect(await store.getPaperProgress(learnerId, 'paper')).toMatchObject({ completedAt });
});

it('orders project submissions newest-first when creation times tie', async () => {
  const store = memoryStore();
  const createdAt = new Date('2026-01-17T12:00:00Z');
  const first = await store.addProjectSubmission(learnerId, {
    projectId: 'project',
    results: { version: 1 },
    passed: 0,
    total: 1,
    metrics: {},
    createdAt,
  });
  const second = await store.addProjectSubmission(learnerId, {
    projectId: 'project',
    results: { version: 2 },
    passed: 1,
    total: 1,
    metrics: {},
    createdAt,
  });

  expect(await store.listProjectSubmissions(learnerId, { limit: 1 })).toEqual([second]);
  expect(first.id).not.toBe(second.id);
  const restored = memoryStore({ projectSubmissions: new Map([[learnerId, [first, second]]]) });
  const next = await restored.addProjectSubmission('another-learner', second);
  expect([first.id, second.id]).not.toContain(next.id);
});

it('clears activity links for both learners when their seeded hint is shared', async () => {
  const otherLearnerId = 'other';
  const hint = {
    exerciseId: 'vectors-q1',
    activityId: 'activity-1',
    createdAt: new Date('2026-01-17T12:00:00Z'),
    level: 1,
  };
  const store = memoryStore({
    hints: new Map([
      [learnerId, [hint]],
      [otherLearnerId, [hint]],
    ]),
  });
  const session = await store.insertSession(learnerId, sessionRow(hint.createdAt));
  const [activity] = await store.insertActivities(learnerId, session.id, [activityRow(0)]);
  expect(activity.id).toBe(hint.activityId);

  await store.transaction((tx) => tx.deleteActivities(learnerId, { ids: [activity.id] }));

  for (const owner of [learnerId, otherLearnerId]) {
    expect((await store.readHintEvidence(owner, hint.exerciseId)).hints).toEqual([
      { activityId: null, createdAt: hint.createdAt, level: hint.level },
    ]);
  }
});

it('does not expose mutable mastery records or cards from memoryStore', async () => {
  const store = memoryStore();
  const record = initialMastery('vectors', 'math');
  const dueAt = new Date('2026-01-17T12:00:00.000Z');
  await store.saveMastery(learnerId, record);
  const inserted = await store.insertReviewCard(learnerId, {
    conceptId: 'vectors',
    dimension: 'math',
    fsrs: newReviewCard(dueAt),
    dueAt,
    lastReviewAt: null,
    reps: 0,
    lapses: 0,
  });
  const [listedMastery] = await store.listMastery(learnerId);
  const [listedCard] = await store.listReviewCards(learnerId);
  listedMastery.independentItemIds.push('vectors-1');
  listedCard.fsrs.due.setUTCDate(18);
  listedCard.dueAt.setUTCDate(19);
  expect(await store.getMastery(learnerId, 'vectors', 'math')).toEqual(record);
  expect(await store.getReviewCard(learnerId, 'vectors', 'math')).toEqual(inserted);
});

it('preserves writes for other learners made while a transaction is open', async () => {
  const store = memoryStore();
  const otherLearnerId = 'other';
  const { inside, outside } = await store.transaction(async (tx) => {
    const inside = tx.addRemediationFlag(learnerId, {
      conceptId: 'vectors',
      targetPrereqId: null,
    });
    const outside = store.addRemediationFlag(otherLearnerId, {
      conceptId: 'vectors',
      targetPrereqId: null,
    });
    return { inside, outside };
  });

  expect(await store.listOpenRemediationFlags(learnerId)).toEqual([inside]);
  expect(await store.listOpenRemediationFlags(otherLearnerId)).toEqual([outside]);
  expect(inside.id).not.toBe(outside.id);
});

it('preserves the starting snapshot when the parent writes before the first transaction read', async () => {
  const store = memoryStore();
  const before = initialMastery('before', 'math');
  await store.saveMastery(learnerId, before);
  await store.transaction(async (tx) => {
    await store.saveMastery(learnerId, initialMastery('after', 'math'));
    expect(await tx.listMastery(learnerId)).toEqual([before]);
    await tx.transaction(async (nested) => {
      await tx.saveMastery('other', before);
      expect(await nested.listMastery('other')).toEqual([]);
    });
  });
  expect(await store.listMastery(learnerId)).toHaveLength(2);
});

it('does not overwrite a parent write for the same learner on conflict', async () => {
  const store = memoryStore();
  const outside = initialMastery('vectors', 'math');
  await expect(
    store.transaction(async (tx) => {
      await tx.saveMastery(learnerId, initialMastery('matrices', 'math'));
      await store.saveMastery(learnerId, outside);
    }),
  ).rejects.toThrow('Learner state changed outside this transaction.');
  expect(await store.listMastery(learnerId)).toEqual([outside]);
});

it('does not conflict with a parent write when a duplicate XP insert is a no-op', async () => {
  const store = memoryStore();
  const event = {
    kind: 'quiz' as const,
    sourceKey: 'quiz:one',
    conceptId: null,
    amount: 5,
    earnedAt: new Date('2026-01-17T12:00:00Z'),
    localDate: '2026-01-17',
  };
  const mastery = initialMastery('vectors', 'math');
  await store.insertXpEventOnce(learnerId, event);

  const inserted = await store.transaction(async (tx) => {
    const inserted = await tx.insertXpEventOnce(learnerId, { ...event, amount: 999 });
    await store.saveMastery(learnerId, mastery);
    return inserted;
  });

  expect(inserted).toBe(false);
  expect(await store.listMastery(learnerId)).toEqual([mastery]);
  expect(await store.listXpEvents(learnerId, {})).toEqual([
    expect.objectContaining({ sourceKey: event.sourceKey, amount: event.amount }),
  ]);
});

it('closes a retained transaction handle after commit', async () => {
  const store = memoryStore();
  const flag = { conceptId: 'vectors', targetPrereqId: null };
  const { tx, saved } = await store.transaction(async (tx) => ({
    tx,
    saved: tx.addRemediationFlag(learnerId, flag),
  }));

  expect(() => tx.addRemediationFlag(learnerId, flag)).toThrow('transaction is closed');
  await expect(tx.listOpenRemediationFlags(learnerId)).rejects.toThrow('transaction is closed');
  const next = store.addRemediationFlag(learnerId, flag);
  expect(next.id).not.toBe(saved.id);
  expect(await store.listOpenRemediationFlags(learnerId)).toEqual([saved, next]);
});

it('closes a retained savepoint handle after rollback without closing its parent', async () => {
  const store = memoryStore();
  const flag = { conceptId: 'vectors', targetPrereqId: null };
  await store.transaction(async (tx) => {
    const retained: Array<typeof tx> = [];
    await expect(
      tx.transaction(async (savepoint) => {
        retained.push(savepoint);
        savepoint.addRemediationFlag(learnerId, flag);
        throw new Error('Roll back the savepoint.');
      }),
    ).rejects.toThrow('Roll back the savepoint.');

    await expect(retained[0].transaction(async () => {})).rejects.toThrow('transaction is closed');
    expect(await tx.listOpenRemediationFlags(learnerId)).toEqual([]);
    tx.addRemediationFlag(learnerId, flag);
  });
  expect(await store.listOpenRemediationFlags(learnerId)).toHaveLength(1);
});
