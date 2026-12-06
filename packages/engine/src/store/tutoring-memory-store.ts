import type {
  MemorySource,
  StudyMemoryFeedback,
  StudyMemoryNote,
  TutoringMemoryRequest,
  TutoringOverride,
} from '../api/tutoring-memory.js';

export type StoredStudyMemory = {
  id: string;
  note: StudyMemoryNote;
  createdVia: MemorySource;
  createdAt: Date;
  updatedAt: Date;
  feedback: StudyMemoryFeedback | null;
};

export interface TutoringMemoryStore {
  listTutoringOverrides(learnerId: string, now: Date): Promise<TutoringOverride[]>;
  saveTutoringOverride(learnerId: string, value: TutoringOverride, now: Date): Promise<void>;
  deleteTutoringOverrides(learnerId: string, id?: string): Promise<void>;
  readReviewPause(learnerId: string, now: Date): Promise<Date | null>;
  writeReviewPause(learnerId: string, until: Date | null, now: Date): Promise<void>;
  listStudyMemories(
    learnerId: string,
    query: TutoringMemoryRequest & { limit: number; evidenceSince?: Date },
  ): Promise<StoredStudyMemory[]>;
  getStudyMemory(learnerId: string, id: string): Promise<StoredStudyMemory | undefined>;
  saveStudyMemory(learnerId: string, memory: StoredStudyMemory): Promise<void>;
  deleteStudyMemories(learnerId: string, id?: string): Promise<void>;
}
