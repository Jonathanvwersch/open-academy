import { initialLearnProgress } from '../lessons/initial-learn-progress.js';
import { type EngineRequest, respond } from './types.js';
export async function standaloneSession(
  request: EngineRequest,
  conceptId: string,
  returnCourse?: string,
) {
  const { store, userId } = request;
  const topic = request.content.conceptsById.get(conceptId);
  const lesson = request.content.lessonsByConcept.get(conceptId);
  if (topic?.status !== 'authored' || !lesson)
    return respond({ error: 'Unknown published topic.' }, 404);
  if (returnCourse && !request.content.courses.some((course) => course.id === returnCourse))
    return respond({ error: 'Unknown return course.' }, 400);
  const active = await store.listSessions(userId, { status: 'active' });
  const existing = active.find((row) => {
    const plan = row.plan as { standaloneTopic?: string; returnCourse?: string } | null;
    return plan?.standaloneTopic === conceptId && plan.returnCourse === returnCourse;
  });
  if (existing) return respond({ id: existing.id });
  const now = request.now();
  const plannedMinutes = topic.est_minutes;
  const session = await store.insertSession(userId, {
    kind: 'custom',
    status: 'active',
    startedAt: now,
    endedAt: null,
    activeSeconds: 0,
    plannedMinutes,
    plan: { standaloneTopic: conceptId, returnCourse },
  });
  const exerciseIds = lesson.final
    ? [lesson.final]
    : lesson.blocks.flatMap((block) => ('exercise' in block ? [block.exercise] : []));
  const progress = await initialLearnProgress(
    store,
    userId,
    { kind: 'learn', conceptId, exerciseIds },
    lesson,
  );
  await store.insertActivities(userId, session.id, [
    {
      idx: 0,
      status: 'in_progress',
      kind: 'learn',
      conceptId,
      projectId: null,
      exerciseIds,
      plannedMinutes,
      reason: { summary: 'Selected topic' },
      startedAt: now,
      completedAt: null,
      progress: progress ?? {},
    },
  ]);
  return respond({ id: session.id }, 201);
}
