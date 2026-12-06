import type {
  MemorySource,
  StudyMemory,
  TutoringApproach,
  TutoringMemoryPayload,
} from '../api/tutoring-memory.js';
import { startOfNextCalendarDay } from '../memory/fsrs.js';
import { localDateKey } from '../progress/xp.js';
import type { StoredStudyMemory } from '../store/tutoring-memory-store.js';
import { readTutoringPreferences, reviewsArePaused } from '../tutor/review-preferences.js';
import { tutoringMemoryRequest, tutoringMemoryUpdate } from '../tutor/tutoring-memory-schema.js';
import { type EngineRequest, respond } from './types.js';

function sameFields(left: Record<string, unknown>, right: Record<string, unknown>) {
  return (
    Object.keys(left).length === Object.keys(right).length &&
    Object.entries(left).every(([key, value]) => right[key] === value)
  );
}

function display({
  id,
  note,
  createdVia,
  feedback,
  createdAt,
  updatedAt,
}: StoredStudyMemory): StudyMemory {
  return {
    ...note,
    id,
    createdVia,
    feedback,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

function approachEvidence(rows: StoredStudyMemory[], timeZone: string) {
  const history = new Map<TutoringApproach, Map<string, string>>();
  const excluded = new Set<TutoringApproach>();
  for (const { id, note, feedback, createdAt } of rows) {
    if (note.kind !== 'approach' || !feedback) continue;
    if (feedback === 'unhelpful') {
      excluded.add(note.approach);
      continue;
    }
    const day = localDateKey(createdAt, timeZone);
    const days = history.get(note.approach) ?? new Map<string, string>();
    if (!days.has(day)) days.set(day, id);
    history.set(note.approach, days);
  }
  return [...history]
    .filter(([approach, days]) => days.size >= 2 && !excluded.has(approach))
    .sort((left, right) => right[1].size - left[1].size || left[0].localeCompare(right[0]))
    .map(([approach, days]) => ({
      approach,
      helpfulDays: days.size,
      memoryIds: [...days.values()],
    }));
}

export async function readTutoringMemory(request: EngineRequest, input: unknown) {
  const parsed = tutoringMemoryRequest.safeParse(input);
  if (!parsed.success) return respond({ error: 'Invalid tutoring memory request' }, 400);
  const { store, userId, timeZone } = request;
  const now = request.now();
  const { topic, conceptId } = parsed.data;
  const pageSize = 12;
  const [settings, until, rows, approachHistory, activeOverrides] = await Promise.all([
    store.getSettings(userId),
    store.readReviewPause(userId, now),
    store.listStudyMemories(userId, {
      ...parsed.data,
      sessionId: parsed.data.sourceSessionId,
      limit: pageSize + 1,
    }),
    topic || conceptId
      ? store.listStudyMemories(userId, {
          topic,
          conceptId,
          courseId: parsed.data.courseId,
          kind: 'approach',
          evidenceSince: new Date(+now - 90 * 86_400_000),
          limit: 30,
        })
      : [],
    store.listTutoringOverrides(userId, now),
  ]);
  const preferences = readTutoringPreferences(settings?.prefs);
  const overrides = activeOverrides.filter(
    (row) => !parsed.data.sessionId || !row.sessionId || row.sessionId === parsed.data.sessionId,
  );
  const effectivePreferences = { ...preferences };
  for (const row of overrides.filter((row) => !row.sessionId))
    Object.assign(effectivePreferences, row.preferences);
  if (parsed.data.sessionId) {
    for (const row of overrides.filter((row) => row.sessionId === parsed.data.sessionId))
      Object.assign(effectivePreferences, row.preferences);
  }
  const last = rows[pageSize - 1];
  const page = rows.slice(0, pageSize);
  const sessionIds = [
    ...new Set(
      page.flatMap(({ note }) =>
        note.kind === 'handoff' && note.sessionId ? [note.sessionId] : [],
      ),
    ),
  ];
  const sessions = sessionIds.length ? await store.listSessions(userId, { ids: sessionIds }) : [];
  const resumable = new Set(
    sessions
      .filter((row) => row.status === 'active' || row.status === 'planned')
      .map((row) => row.id),
  );
  const evidence = approachEvidence(approachHistory, timeZone);
  const payload: TutoringMemoryPayload = {
    preferences,
    effectivePreferences,
    overrides,
    nextCursor:
      rows.length > pageSize && last ? `${last.updatedAt.toISOString()}|${last.id}` : null,
    reviewsPaused: reviewsArePaused(preferences, until, now, timeZone),
    reviewsPausedUntil: until?.toISOString() ?? null,
    timeZone,
    memories: page.map((row) => {
      const memory = display(row);
      if (memory.kind === 'handoff' && memory.sessionId)
        memory.sessionResumable = resumable.has(memory.sessionId);
      return memory;
    }),
    approachEvidence: evidence,
    suggestedApproaches: evidence.map((item) => item.approach),
  };
  return respond(payload);
}

export async function updateTutoringMemory(
  request: EngineRequest,
  input: unknown,
  source: MemorySource = 'engine',
) {
  const parsed = tutoringMemoryUpdate.safeParse(input);
  if (!parsed.success) return respond({ error: 'Invalid tutoring memory update' }, 400);
  const change = parsed.data;
  const { store, userId, timeZone } = request;
  return store.transaction(async (tx) => {
    await tx.lockLearner(userId, 'no_key_update');
    const now = request.now();
    switch (change.action) {
      case 'set_override': {
        const sessionId = change.sessionId ?? null;
        if (sessionId) {
          const [session] = await tx.listSessions(userId, { ids: [sessionId] });
          if (!session) return respond({ error: 'Study session not found' }, 404);
          if (session.status !== 'active' && session.status !== 'planned')
            return respond({ error: 'This study session has ended' }, 409);
        }
        const until =
          change.until === 'session'
            ? null
            : change.until === 'tonight'
              ? startOfNextCalendarDay(now, timeZone)
              : new Date(change.until);
        if (until && until <= now)
          return respond({ error: 'Choose an override that ends in the future' }, 400);
        const expiresAt = until?.toISOString() ?? null;
        const active = await tx.listTutoringOverrides(userId, now);
        // Replaying the same change should leave its precedence intact.
        const latest = active.filter((row) => row.sessionId === sessionId).at(-1);
        if (latest?.expiresAt === expiresAt && sameFields(latest.preferences, change.preferences))
          return respond({ override: latest });
        const override = {
          id: request.newId(),
          preferences: change.preferences,
          sessionId,
          expiresAt,
        };
        await tx.saveTutoringOverride(userId, override, now);
        return respond({ override }, 201);
      }
      case 'forget_override':
        await tx.deleteTutoringOverrides(userId, change.id);
        return respond({ forgotten: true });
      case 'set_preferences': {
        const settings = await tx.getSettings(userId);
        const previous = readTutoringPreferences(settings?.prefs);
        const preferences = { ...previous, ...change.preferences };
        const cleaned = Object.fromEntries(
          Object.entries(preferences).filter(([, value]) => value !== null),
        );
        await tx.patchSettings(userId, { prefs: { ...settings?.prefs, tutoring: cleaned } });
        return respond({ preferences: cleaned });
      }
      case 'pause_reviews': {
        const until =
          change.until === 'tonight'
            ? startOfNextCalendarDay(now, timeZone)
            : new Date(change.until);
        if (!Number.isFinite(+until) || until <= now)
          return respond({ error: 'Choose a review pause that ends in the future' }, 400);
        await tx.writeReviewPause(userId, until, now);
        return respond({ reviewsPaused: true, reviewsPausedUntil: until.toISOString(), timeZone });
      }
      case 'resume_reviews': {
        await tx.writeReviewPause(userId, null, now);
        const preferences = readTutoringPreferences((await tx.getSettings(userId))?.prefs);
        return respond({
          reviewsPaused: reviewsArePaused(preferences, null, now, timeZone),
          reviewsPausedUntil: null,
          timeZone,
        });
      }
      case 'save_memory': {
        if (change.creationId) {
          const replay = await tx.getStudyMemory(userId, change.creationId);
          if (replay)
            return sameFields(replay.note, change.memory)
              ? respond({ memory: display(replay) })
              : respond({ error: 'This creation ID already belongs to a different note' }, 409);
        }
        let old = change.id ? await tx.getStudyMemory(userId, change.id) : undefined;
        if (change.id && !old) return respond({ error: 'Memory not found' }, 404);
        if (
          change.memory.courseId &&
          change.memory.courseId !== old?.note.courseId &&
          !request.content.coursesById.has(change.memory.courseId)
        )
          return respond({ error: 'Course not found' }, 404);
        if (
          change.memory.conceptId &&
          change.memory.conceptId !== old?.note.conceptId &&
          !request.content.conceptsById.has(change.memory.conceptId)
        )
          return respond({ error: 'Course topic not found' }, 404);
        if (change.memory.sessionId) {
          if (old?.note.sessionId !== change.memory.sessionId) {
            const [session] = await tx.listSessions(userId, { ids: [change.memory.sessionId] });
            if (!session) return respond({ error: 'Study session not found' }, 404);
          }
          if (change.memory.kind === 'handoff') {
            const [handoff] = await tx.listStudyMemories(userId, {
              sessionId: change.memory.sessionId,
              kind: 'handoff',
              limit: 1,
            });
            if (handoff && change.creationId && handoff.id !== change.creationId)
              return respond(
                { error: 'A handoff was already saved. Reopen it before saving your edit.' },
                409,
              );
            if (old && handoff && old.id !== handoff.id)
              return respond({ error: 'This session already has a handoff' }, 409);
            old ??= handoff;
          }
        }
        if (old && sameFields(old.note, change.memory)) return respond({ memory: display(old) });
        if (
          old &&
          change.expectedUpdatedAt &&
          old.updatedAt.toISOString() !== change.expectedUpdatedAt
        )
          return respond({ error: 'This note changed. Reopen it before saving your edit.' }, 409);
        const saved: StoredStudyMemory = {
          id: old?.id ?? change.creationId ?? request.newId(),
          createdVia: old?.createdVia ?? source,
          note: change.memory,
          // A rating describes the original note. Ask for fresh feedback after an edit.
          feedback: null,
          createdAt: old?.createdAt ?? now,
          updatedAt: old ? new Date(Math.max(+now, +old.updatedAt + 1)) : now,
        };
        await tx.saveStudyMemory(userId, saved);
        return respond({ memory: display(saved) }, old ? 200 : 201);
      }
      case 'rate_memory': {
        const memory = await tx.getStudyMemory(userId, change.id);
        if (!memory) return respond({ error: 'Memory not found' }, 404);
        if (memory.note.kind !== 'approach')
          return respond({ error: 'Feedback applies to teaching approaches' }, 400);
        if (memory.feedback === change.feedback) return respond({ memory: display(memory) });
        if (memory.updatedAt.toISOString() !== change.expectedUpdatedAt)
          return respond({ error: 'This note changed. Review it before rating it.' }, 409);
        const saved = {
          ...memory,
          feedback: change.feedback,
          updatedAt: new Date(Math.max(+now, +memory.updatedAt + 1)),
        };
        await tx.saveStudyMemory(userId, saved);
        return respond({ memory: display(saved) });
      }
      case 'forget_memory':
        await tx.deleteStudyMemories(userId, change.id);
        return respond({ forgotten: true });
      case 'clear_memory': {
        await tx.deleteStudyMemories(userId);
        await tx.deleteTutoringOverrides(userId);
        await tx.writeReviewPause(userId, null, now);
        const { tutoring: _tutoring, ...prefs } = (await tx.getSettings(userId))?.prefs ?? {};
        await tx.patchSettings(userId, { prefs });
        return respond({ cleared: true });
      }
    }
  });
}
