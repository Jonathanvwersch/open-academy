import type { ContentIndex, IndexedExercise, IndexedLesson } from '../course/types.js';
import type { applyMastery } from '../memory/mastery-service.js';
import type { LessonStore } from '../store/lesson-store.js';
import type { GradeResult } from './grading/types.js';

export type LessonCommand = {
  userId: string;
  conceptId: string;
  timeZone: string;
  resolved: { index: ContentIndex; lesson: IndexedLesson };
};
export type Attachment = { activityId?: string; sessionId?: string };
export type ProblemAnswer = Attachment & {
  mcpSubmission?: 'hold' | 'submit' | 'confirmed';
  problemId: string;
  revealSolution?: boolean;
  answer: unknown;
  durationMs?: number;
};
export type QuizAnswer = {
  itemId: string;
  expectedAnswered?: boolean;
  answer: unknown;
  durationMs?: number;
};
type MasteryHost = { applyMastery: typeof applyMastery };
export type LessonGrader = (
  exercise: IndexedExercise,
  answer: unknown,
  options: { random: () => number; requireAnswer?: true },
) => Promise<GradeResult>;

export type ProblemAnswerHost<S extends LessonStore> = MasteryHost & {
  grade: LessonGrader;
  hasTutorReply(store: S, learnerId: string, problemId: string): Promise<boolean>;
};

export type QuizSubmitHost = MasteryHost & { grade: LessonGrader };
