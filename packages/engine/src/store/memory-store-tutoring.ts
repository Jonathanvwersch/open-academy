import type { TutoringOverride } from '../api/tutoring-memory.js';
import type { LearnerState, MemoryStoreContext } from './memory-store-state.js';
import type { TutoringMemoryStore } from './tutoring-memory-store.js';

export function memoryTutoringStore({
  data,
  stateFor,
  markWrite,
  assertOpen,
}: Pick<
  MemoryStoreContext,
  'data' | 'stateFor' | 'markWrite' | 'assertOpen'
>): TutoringMemoryStore {
  function activeOverride(value: TutoringOverride, state: LearnerState, now: Date) {
    const session = value.sessionId ? state.sessions.get(value.sessionId) : null;
    return (
      (!value.expiresAt || Date.parse(value.expiresAt) > +now) &&
      (!value.sessionId || session?.status === 'planned' || session?.status === 'active')
    );
  }
  return {
    async listTutoringOverrides(learnerId, now) {
      assertOpen();
      const state = data.learners.get(learnerId);
      return state
        ? structuredClone(
            [...state.tutoringOverrides.values()].filter((row) => activeOverride(row, state, now)),
          )
        : [];
    },
    async saveTutoringOverride(learnerId, value, now) {
      assertOpen();
      const state = stateFor(learnerId);
      for (const [id, row] of state.tutoringOverrides) {
        if (!activeOverride(row, state, now)) state.tutoringOverrides.delete(id);
      }
      state.tutoringOverrides.set(value.id, structuredClone(value));
      markWrite(learnerId);
    },
    async deleteTutoringOverrides(learnerId, id) {
      assertOpen();
      const rows = stateFor(learnerId).tutoringOverrides;
      if (id) rows.delete(id);
      else rows.clear();
      markWrite(learnerId);
    },
    async readReviewPause(learnerId, now) {
      assertOpen();
      const until = data.learners.get(learnerId)?.reviewPausedUntil;
      return until && until > now ? new Date(until) : null;
    },
    async writeReviewPause(learnerId, until) {
      assertOpen();
      stateFor(learnerId).reviewPausedUntil = until && new Date(until);
      markWrite(learnerId);
    },
    async listStudyMemories(learnerId, query) {
      assertOpen();
      const rows = [...(data.learners.get(learnerId)?.studyMemories.values() ?? [])];
      const terms = query.query?.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
      const [afterTime, afterId] = query.cursor?.split('|') ?? [];
      const matches = rows.filter(({ note, updatedAt, id, createdAt, feedback }) => {
        if (query.id && id !== query.id) return false;
        if (query.evidenceSince && (!feedback || createdAt < query.evidenceSince)) return false;
        if (
          afterTime &&
          (+updatedAt > Date.parse(afterTime) ||
            (+updatedAt === Date.parse(afterTime) && id <= afterId))
        )
          return false;
        if (query.courseId && note.courseId && note.courseId !== query.courseId) return false;
        if (query.sessionId && note.sessionId !== query.sessionId) return false;
        if (query.kind && note.kind !== query.kind) return false;
        if (query.conceptId && note.conceptId) {
          if (query.conceptId !== note.conceptId) return false;
        } else if (query.topic) {
          if (note.topic.toLowerCase() !== query.topic.toLowerCase()) return false;
        } else if (query.conceptId) return false;
        const words: string[] =
          `${note.topic} ${note.summary} ${'nextStep' in note ? note.nextStep : ''}`
            .toLowerCase()
            .match(/[\p{L}\p{N}]+/gu) ?? [];
        return (!query.query || terms.length > 0) && terms.every((term) => words.includes(term));
      });
      return structuredClone(
        matches
          .sort(
            (left, right) => +right.updatedAt - +left.updatedAt || left.id.localeCompare(right.id),
          )
          .slice(0, query.limit),
      );
    },
    async getStudyMemory(learnerId, id) {
      assertOpen();
      return structuredClone(data.learners.get(learnerId)?.studyMemories.get(id));
    },
    async saveStudyMemory(learnerId, memory) {
      assertOpen();
      stateFor(learnerId).studyMemories.set(memory.id, structuredClone(memory));
      markWrite(learnerId);
    },
    async deleteStudyMemories(learnerId, id) {
      assertOpen();
      const memories = stateFor(learnerId).studyMemories;
      if (id) memories.delete(id);
      else memories.clear();
      markWrite(learnerId);
    },
  };
}
