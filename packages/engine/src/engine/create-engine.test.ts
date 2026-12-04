import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import { activityRow, sessionRow } from '../store/learner-store.contract.js';
import { memoryStore } from '../store/memory-store.js';
import { createEngine } from './create-engine.js';
import type { EngineHintContext } from './types.js';

const content = loadContentFromDirectory(
  fileURLToPath(new URL('../../../../content', import.meta.url)),
);

async function continueFixture(
  options: {
    kind?: 'learn' | 'practice';
    conceptId?: string | null;
    progress?: Record<string, unknown>;
    runStatus?: 'in_progress' | 'quiz' | 'completed';
  } = {},
) {
  const index = await content;
  const lessonEntry = [...index.lessonsByConcept.entries()].find(([, lesson]) => lesson.final);
  if (!lessonEntry) throw new Error('Missing lesson final fixture');
  const [conceptId, lesson] = lessonEntry;
  const finalId = lesson.final;
  if (!finalId) throw new Error('Missing lesson final fixture');
  const learnerId = 'continue-learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const session = await store.insertSession(learnerId, sessionRow(now));
  const progress = { ...(options.progress ?? {}) };
  if (Array.isArray(progress.completedExerciseIds)) {
    progress.completedExerciseIds = progress.completedExerciseIds.map((id) =>
      id === 'final' ? finalId : id,
    );
  }
  const [activity] = await store.insertActivities(learnerId, session.id, [
    activityRow(0, {
      kind: options.kind ?? 'learn',
      status: 'in_progress',
      conceptId: options.conceptId === undefined ? conceptId : options.conceptId,
      exerciseIds: [finalId],
      progress,
    }),
  ]);
  if (!activity) throw new Error('Activity did not insert');
  if (options.runStatus) {
    const run = await store.insertLessonRunIfAbsent(learnerId, {
      conceptId,
      status: options.runStatus,
      startedAt: now,
      updatedAt: now,
      completedAt: options.runStatus === 'completed' ? now : null,
      quizPassedAt: options.runStatus === 'completed' ? now : null,
      attempt: 1,
      haltedAt: null,
      retryAfter: null,
      haltedPointIndex: null,
      haltCount: 0,
    });
    if (!run) throw new Error('Lesson run did not insert');
  }
  const learner = createEngine({ content: async () => index, store }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });
  return { activity, finalId, learner, learnerId, session, store };
}

test('partial settings updates preserve earlier edits for a reused learner', async () => {
  const index = await content;
  const learnerId = 'settings-learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore({
    settings: new Map([
      [
        learnerId,
        {
          activeCourseId: null,
          studySetInitializedAt: null,
          startDate: '2026-01-17',
          timeZone: 'UTC',
          prefs: {},
        },
      ],
    ]),
  });
  const learner = createEngine({ content: async () => index, store }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });

  await learner.saveSettings({ body: { scheduleMinutes: 90 } });
  await learner.saveSettings({ body: { quizTimeMultiplier: 2 } });

  expect(await store.getSettings(learnerId)).toMatchObject({
    prefs: { scheduleMinutes: 90, quizTimeMultiplier: 2 },
  });
});

test('graded attempt outcomes include retries and persist with completed attempts', async () => {
  const index = await content;
  const exercise = index.exercises.find(({ type, role }) => type === 'mc' && role !== 'diagnostic');
  if (!exercise) throw new Error('Missing multiple-choice exercise fixture');
  const learnerId = 'attempt-outcome-learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const session = await store.insertSession(learnerId, sessionRow(now));
  const [activity] = await store.insertActivities(learnerId, session.id, [
    activityRow(0, {
      kind: 'practice',
      status: 'in_progress',
      exerciseIds: [exercise.id],
    }),
  ]);
  if (!activity) throw new Error('Activity did not insert');
  let gradedAttempts = 0;
  const learner = createEngine({
    content: async () => index,
    store,
    grade: async () => {
      const correct = gradedAttempts++ === 0 ? 0 : 1;
      return {
        status: 'graded',
        correct,
        credit: correct,
        feedback: 'Graded answer.',
        graded_by: 'deterministic',
      };
    },
  }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });
  const body = {
    exerciseId: exercise.id,
    activityId: activity.id,
    answer: 'submitted answer',
    mode: 'practice',
  };

  expect(await learner.exerciseAttempt({ body })).toMatchObject({
    status: 200,
    body: { status: 'graded', correct: 0, retryAllowed: true, outcome: 'incorrect' },
  });
  expect(
    (await store.listActivities(learnerId, { ids: [activity.id] }))[0]?.progress,
  ).not.toHaveProperty('outcomes');

  expect(await learner.exerciseAttempt({ body })).toMatchObject({
    status: 200,
    body: { status: 'graded', correct: 1, retryAllowed: false, outcome: 'correct' },
  });
  expect(await store.listActivities(learnerId, { ids: [activity.id] })).toMatchObject([
    { progress: { completedExerciseIds: [exercise.id], outcomes: { [exercise.id]: 'correct' } } },
  ]);
});

test('a finalized lesson explanation earns XP once even when its grade is zero', async () => {
  const { activity, finalId, learner, learnerId, store } = await continueFixture({
    runStatus: 'quiz',
  });
  const submit = (answer: unknown) =>
    learner.exerciseAttempt({ body: { exerciseId: finalId, activityId: activity.id, answer } });
  const draft = await submit({ text: 'My explanation' });
  expect(draft).toMatchObject({ body: { status: 'self_check_required' } });
  expect(draft.body).not.toHaveProperty('outcome');
  const answer = { text: 'My explanation', metCriteria: [] };
  const firstGrade = await submit(answer);
  expect(firstGrade).toMatchObject({ body: { correct: 0, retryAllowed: true } });
  expect(await store.listXpEvents(learnerId, {})).toEqual([]);

  expect(await submit(answer)).toMatchObject({
    body: { correct: 0, retryAllowed: false, activityCompleted: false, xpAwarded: 5 },
  });
  expect(await submit(answer)).toMatchObject({ status: 409 });
  expect(await store.listXpEvents(learnerId, {})).toMatchObject([{ amount: 5 }]);
});

test('activity progress patches preserve stored fields', async () => {
  const index = await content;
  const learnerId = 'progress-merge-learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const session = await store.insertSession(learnerId, sessionRow(now));
  const [activity] = await store.insertActivities(learnerId, session.id, [
    activityRow(0, {
      kind: 'practice',
      status: 'in_progress',
      progress: { answerDraft: 'keep my work' },
    }),
  ]);
  if (!activity) throw new Error('Activity did not insert');
  const learner = createEngine({ content: async () => index, store }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });

  expect(
    await learner.activityProgress({
      sessionId: session.id,
      activityId: activity.id,
      body: { lessonViewed: true },
    }),
  ).toMatchObject({ status: 200 });
  expect(await store.listActivities(learnerId, { ids: [activity.id] })).toMatchObject([
    { progress: { answerDraft: 'keep my work', lessonViewed: true } },
  ]);
});

test('continueActivity advances lesson stages and completes eligible runs', async () => {
  const finalStage = await continueFixture({ runStatus: 'quiz' });
  expect(
    await finalStage.learner.continueActivity({
      sessionId: finalStage.session.id,
      activityId: finalStage.activity.id,
      body: {},
    }),
  ).toMatchObject({ status: 200 });
  const [finalStageActivity] = await finalStage.store.listActivities(finalStage.learnerId, {
    ids: [finalStage.activity.id],
  });
  expect(finalStageActivity?.progress).toMatchObject({ lessonRunnerContinued: true });
  expect(finalStageActivity?.progress).not.toHaveProperty('finalQuestionContinued');
  expect(finalStageActivity?.progress).not.toHaveProperty('quizContinued');

  for (const options of [
    { runStatus: 'completed' as const, progress: {} },
    {
      runStatus: 'quiz' as const,
      progress: { completedExerciseIds: ['final'] },
    },
  ]) {
    const completed = await continueFixture({
      runStatus: options.runStatus,
      progress: options.progress,
    });
    const activity = completed.activity;
    expect(
      await completed.learner.continueActivity({
        sessionId: completed.session.id,
        activityId: activity.id,
        body: {},
      }),
    ).toMatchObject({ status: 200 });
    expect(
      await completed.store.listActivities(completed.learnerId, { ids: [activity.id] }),
    ).toMatchObject([
      {
        status: 'completed',
        progress: {
          lessonRunnerContinued: true,
          finalQuestionContinued: true,
          quizContinued: true,
        },
      },
    ]);
  }

  const finalQuestion = await continueFixture({
    runStatus: 'quiz',
    progress: { lessonRunnerContinued: true, completedExerciseIds: ['final'] },
  });
  expect(
    await finalQuestion.learner.continueActivity({
      sessionId: finalQuestion.session.id,
      activityId: finalQuestion.activity.id,
      body: { after: 'final' },
    }),
  ).toMatchObject({ status: 200 });
  expect(
    await finalQuestion.learner.continueActivity({
      sessionId: finalQuestion.session.id,
      activityId: finalQuestion.activity.id,
      body: { after: 'final' },
    }),
  ).toMatchObject({ status: 409, body: { error: 'Nothing to continue' } });
  expect(
    await finalQuestion.store.listActivities(finalQuestion.learnerId, {
      ids: [finalQuestion.activity.id],
    }),
  ).toMatchObject([{ status: 'in_progress', progress: { finalQuestionContinued: true } }]);
});

test('continueActivity returns the specified 404 and 409 responses', async () => {
  const missing = await continueFixture({ runStatus: 'quiz' });
  expect(
    await missing.learner.continueActivity({
      sessionId: missing.session.id,
      activityId: 'missing',
      body: {},
    }),
  ).toMatchObject({ status: 404, body: { error: 'Activity not found' } });

  for (const options of [
    { runStatus: 'in_progress' as const },
    {
      runStatus: 'quiz' as const,
      progress: { lessonRunnerContinued: true },
    },
    {
      runStatus: 'in_progress' as const,
      progress: {
        lessonRunnerContinued: true,
        finalQuestionContinued: true,
        quizContinued: false,
      },
    },
    { runStatus: 'completed' as const, kind: 'practice' as const },
    { conceptId: null },
  ]) {
    const fixture = await continueFixture(options);
    expect(
      await fixture.learner.continueActivity({
        sessionId: fixture.session.id,
        activityId: fixture.activity.id,
        body: {},
      }),
    ).toMatchObject({ status: 409, body: { error: 'Nothing to continue' } });
  }

  const fixture = await continueFixture({ runStatus: 'quiz' });
  for (const body of [null, { after: 'quiz' }, { unknown: true }]) {
    expect(
      await fixture.learner.continueActivity({
        sessionId: fixture.session.id,
        activityId: fixture.activity.id,
        body,
      }),
    ).toMatchObject({ status: 400, body: { error: 'Invalid continue request' } });
  }
});

test('hints and quiz reviews accept memory-issued activity and attempt IDs', async () => {
  const index = await content;
  const exercise = index.exercises.find(
    ({ hints, role }) => hints.length > 0 && role !== 'diagnostic',
  );
  const lessonEntry = [...index.lessonsByConcept.entries()].find(
    ([, lesson]) => lesson.knowledge_points?.length,
  );
  if (!exercise || !lessonEntry) throw new Error('Missing lesson or hinted exercise fixture');
  const [conceptId, lesson] = lessonEntry;
  const pointId = lesson.knowledge_points?.[0]?.id;
  if (!pointId) throw new Error('Missing lesson knowledge point fixture');

  const learnerId = 'learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const session = await store.insertSession(learnerId, {
    ...sessionRow(now),
    status: 'completed',
    endedAt: now,
  });
  const [activity] = await store.insertActivities(learnerId, session.id, [
    activityRow(0, { exerciseIds: [exercise.id] }),
  ]);
  if (!activity) throw new Error('Activity did not insert');

  const run = await store.insertLessonRunIfAbsent(learnerId, {
    conceptId,
    status: 'completed',
    startedAt: now,
    updatedAt: now,
    completedAt: now,
    quizPassedAt: now,
    attempt: 1,
    haltedAt: null,
    retryAfter: null,
    haltedPointIndex: null,
    haltCount: 0,
  });
  if (!run) throw new Error('Lesson run did not insert');
  const attempt = await store.insertLessonQuiz(
    learnerId,
    run.id,
    { attemptNo: 1, startedAt: now, submittedAt: now, score: 1, passed: true },
    [
      {
        position: 0,
        knowledgePointId: pointId,
        exerciseId: exercise.id,
        seed: 0,
        answer: '',
        evidence: null,
        correct: 1,
        durationMs: 1_000,
        attemptId: null,
        answeredAt: now,
      },
    ],
  );

  const learner = createEngine({
    content: async () => index,
    store,
    fsrsFuzz: false,
  }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });
  expect(activity.id).toMatch(/^activity-/);
  expect(attempt.id).toMatch(/^lesson-quiz-/);
  expect(
    await learner.hint({ body: { exerciseId: exercise.id, activityId: activity.id } }),
  ).toMatchObject({
    status: 200,
    body: { level: 1, text: exercise.hints[0] },
  });
  expect(await learner.lessonQuizReview({ conceptId, attemptId: attempt.id })).toMatchObject({
    status: 200,
    body: {
      attemptId: attempt.id,
      items: [{ position: 0, pointId, exercise: { id: exercise.id } }],
    },
  });
});

test('hint prompts include the previous answer only when a retry remains', async () => {
  const index = await content;
  const exercise = index.exercises.find(
    ({ type, role, hints }) => type === 'explain' && role !== 'recall' && hints.length === 0,
  );
  if (!exercise) throw new Error('Missing unanswered explain exercise fixture');
  const concept = index.conceptsById.get(exercise.concept);
  const lesson = index.lessonsByConcept.get(exercise.concept);
  const now = new Date('2026-01-17T12:00:00Z');
  const learnerId = 'hint-prompt-learner';
  const answer = { text: 'I multiplied the rates in the wrong order.' };
  const basePrompt = {
    conceptTitle: concept?.title ?? exercise.concept,
    objectives: concept?.objectives.map(({ text }) => text) ?? [],
    lessonSummary:
      lesson?.blocks
        .filter((block) => block.kind === 'summary')
        .map((block) => block.md)
        .join('\n') ?? '',
    exercisePrompt: exercise.prompt,
    exerciseLabel: 'Current question',
    exerciseOptions: [],
    answerKey: '',
    hintLevel: 1,
    authoredHints: [],
    page: 'none',
    page_content: '',
  };

  const getPrompt = async (withWrongAnswer: boolean) => {
    const store = memoryStore();
    if (withWrongAnswer) {
      await store.insertAttempt(learnerId, {
        id: 'attempt-hint-prompt',
        sessionId: null,
        activityId: null,
        exerciseId: exercise.id,
        exerciseVersion: exercise.contentVersion,
        conceptId: exercise.concept,
        dimension: exercise.dimension,
        mode: 'practice',
        answer,
        correct: 0,
        credit: 0,
        hintsUsed: 0,
        attemptNo: 1,
        gradedBy: 'deterministic',
        feedback: { message: 'The intermediate units should cancel.' },
        mistakeCategory: 'incomplete_reasoning',
        durationMs: null,
        createdAt: now,
      });
    }
    let captured: EngineHintContext | undefined;
    const learner = createEngine({
      content: async () => index,
      store,
      tutorEnabled: true,
    }).learner({
      id: learnerId,
      timeZone: 'UTC',
      now: () => now,
      random: () => 0.5,
      generateHint: async (input) => {
        captured = input;
        return { kind: 'ok', text: 'Follow the units through the chain.' };
      },
    });
    expect(await learner.hint({ body: { exerciseId: exercise.id } })).toMatchObject({
      status: 200,
      body: { text: 'Follow the units through the chain.' },
    });
    if (!captured) throw new Error('Hint prompt was not generated');
    return captured;
  };

  expect(await getPrompt(false)).toEqual({
    prompt: {
      ...basePrompt,
      learnerAnswer: '',
      graderVerdict: 'No prior answer.',
      graderFeedback: '',
      solution: '',
      recentMistakes: [],
      problem_status: 'unanswered',
    },
    level: 'nudge',
  });
  expect(await getPrompt(true)).toEqual({
    prompt: {
      ...basePrompt,
      learnerAnswer: answer.text,
      graderVerdict: 'incorrect',
      graderFeedback: 'The intermediate units should cancel.\nThe learner has one more try.',
      solution: '',
      recentMistakes: ['incomplete_reasoning'],
      problem_status: 'retrying',
    },
    level: 'nudge',
  });
});

test('paper summaries save progress and reveal the rubric in the memory store', async () => {
  const index = await content;
  const paper = index.papers[0];
  if (!paper) throw new Error('Missing paper fixture');
  const learnerId = 'learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const learner = createEngine({
    content: async () => index,
    store,
  }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });

  expect(await learner.paper({ id: paper.id })).toMatchObject({
    status: 200,
    body: { paper: { summary: { prompt: paper.summary.prompt } } },
  });
  const saved = await learner.submitPaperSummary({
    id: paper.id,
    body: { summary: 'A concise summary.' },
  });
  expect(saved).toMatchObject({
    status: 200,
    body: { judgement: null, reason: 'Tutor grading is disabled.', completedAt: now.toISOString() },
  });
  expect(await learner.paper({ id: paper.id })).toMatchObject({
    status: 200,
    body: { paper: { summary: { rubric: paper.summary.rubric } } },
  });
  expect(await store.getPaperProgress(learnerId, paper.id)).toMatchObject({
    summary: 'A concise summary.',
    summaryJudgement: null,
    completedAt: now,
  });
});

test('paper summary accepts memory activity IDs and advances from current session activities', async () => {
  const index = await content;
  const paper = index.papers[0];
  if (!paper) throw new Error('Missing paper fixture');
  const learnerId = 'learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const session = await store.insertSession(learnerId, sessionRow(now));
  const [activity, nextActivity] = await store.insertActivities(learnerId, session.id, [
    activityRow(0, { kind: 'paper', status: 'in_progress' }),
    activityRow(1, { kind: 'practice', status: 'planned' }),
  ]);
  if (!activity || !nextActivity) throw new Error('Session activities did not insert');
  expect(activity.id).toMatch(/^activity-/);

  const judgementValue = {
    criteria: [{ id: 'summary', judgement: 'met' as const, evidence: 'It states the main point.' }],
    feedback_md: 'Clear summary.',
  };
  type JudgementResult = { judgement: typeof judgementValue } | { reason: string };
  let signalJudgeStarted!: () => void;
  let resolveJudgement!: (result: JudgementResult) => void;
  const judgeStarted = new Promise<void>((resolve) => {
    signalJudgeStarted = resolve;
  });
  const judgement = new Promise<JudgementResult>((resolve) => {
    resolveJudgement = resolve;
  });
  const learner = createEngine({ content: async () => index, store }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
    judgeExplanation: async () => {
      signalJudgeStarted();
      return judgement;
    },
  });

  const submitted = learner.submitPaperSummary({
    id: paper.id,
    body: { summary: 'A concise summary.', activityId: activity.id },
  });
  await judgeStarted;
  await store.patchActivities(
    learnerId,
    { ids: [nextActivity.id] },
    { status: 'completed', completedAt: now },
  );
  resolveJudgement({ judgement: judgementValue });
  expect(await submitted).toMatchObject({ status: 200, body: { judgement: judgementValue } });
  expect(await store.listActivities(learnerId, { ids: [nextActivity.id] })).toMatchObject([
    { status: 'completed' },
  ]);
});

test('a completed lesson is unpinned when its content gains a knowledge point', async () => {
  const originalIndex = await content;
  const fixture = [...originalIndex.lessonsByConcept.entries()].flatMap(([conceptId, lesson]) => {
    const progression = (lesson.knowledge_points ?? []).map((point) => ({
      point,
      exercises: point.problems
        .flatMap((id) => {
          const exercise = originalIndex.exercisesById.get(id);
          return exercise && exercise.role !== 'recall' ? [exercise] : [];
        })
        .slice(0, 2),
    }));
    return progression.length === 3 && progression.every(({ exercises }) => exercises.length === 2)
      ? [{ conceptId, lesson, progression }]
      : [];
  })[0];
  if (!fixture) throw new Error('Missing three-point lesson fixture');
  const { conceptId, lesson, progression } = fixture;
  const points = progression.map(({ point }) => point);
  const firstPoint = points[0];
  const firstProblem = progression[0]?.exercises[0];
  if (!firstPoint || !firstProblem) throw new Error('Missing lesson progression problems');
  const contentIndex = {
    ...originalIndex,
    lessonsByConcept: new Map(originalIndex.lessonsByConcept),
  };
  const learnerId = 'learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const session = await store.insertSession(learnerId, {
    ...sessionRow(now),
    status: 'completed',
    endedAt: now,
  });
  const [completedActivity, nextActivity] = await store.insertActivities(learnerId, session.id, [
    activityRow(0, {
      conceptId,
      exerciseIds: [lesson.final ?? firstProblem.id],
      status: 'completed',
      progress: { lessonRunnerContinued: true, finalQuestionContinued: true },
    }),
    activityRow(1, {
      conceptId,
      kind: 'practice',
      exerciseIds: [firstProblem.id],
      status: 'in_progress',
    }),
  ]);
  if (!completedActivity || !nextActivity) throw new Error('Session activities did not insert');
  const run = await store.insertLessonRunIfAbsent(learnerId, {
    conceptId,
    status: 'completed',
    startedAt: now,
    updatedAt: now,
    completedAt: now,
    quizPassedAt: now,
    attempt: 1,
    haltedAt: null,
    retryAfter: null,
    haltedPointIndex: null,
    haltCount: 0,
  });
  if (!run) throw new Error('Lesson run did not insert');
  await Promise.all(
    progression.flatMap(({ point, exercises }) =>
      exercises.map((exercise, position) =>
        store.insertLessonProblem(learnerId, run.id, {
          knowledgePointId: point.id,
          round: 1,
          position,
          exerciseId: exercise.id,
          seed: null,
          practiceOnly: false,
          assisted: false,
          servedAt: now,
          answeredAt: now,
          correct: 1,
          attemptId: null,
        }),
      ),
    ),
  );

  const learner = createEngine({
    content: async () => contentIndex,
    store,
    fsrsFuzz: false,
  }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });
  const readSession = async () => {
    const result = await learner.session({ sessionId: session.id });
    expect(result.status).toBe(200);
    return result.body as {
      current: { activityId?: string; openableIds: string[] };
      activities: Array<{ id: string; lessonRunner?: boolean; lessonQuiz?: boolean }>;
    };
  };
  expect((await readSession()).current).toEqual({
    activityId: completedActivity.id,
    openableIds: [],
  });

  contentIndex.lessonsByConcept.set(conceptId, {
    ...lesson,
    knowledge_points: [...points, { ...firstPoint, id: `${firstPoint.id}-added` }],
  });
  const changed = await readSession();
  expect(changed.current).toEqual({
    activityId: nextActivity.id,
    openableIds: [completedActivity.id, nextActivity.id],
  });
  expect(changed.activities.find(({ id }) => id === completedActivity.id)).toMatchObject({
    lessonRunner: true,
    lessonQuiz: false,
  });
  expect(await store.getLessonRun(learnerId, { runId: run.id })).toMatchObject({
    status: 'completed',
  });
});
