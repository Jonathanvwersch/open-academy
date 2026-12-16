import type { ClientExercise } from './exercises.js';

export interface PlacementStartPayload {
  id: string;
}

export type PlacementNextPayload =
  | { complete: true }
  | {
      complete: false;
      courseTitle: string;
      questionNumber: number;
      maxQuestions: number;
      exercise: ClientExercise;
    };

export interface PlacementResultsPayload {
  courseId: string;
  courseTitle: string;
  placedOut: string[];
  foundationsPlacedOut: string[];
  movedBack: string[];
  topicsTotal: number;
  topicsDone: number;
  firstTopic: string | null;
  skills?: Array<{
    id: string;
    label: string;
    level: 0 | 1 | 2 | 3 | 4 | 5 | null;
    note?: string;
  }>;
  skillMap?: string;
  guidance?: string;
}

export type PlacementAnswerInput =
  | { exerciseId: string; answer: unknown }
  | { exerciseId: string; dontKnow: true };
