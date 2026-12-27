export interface ClientExercise {
  id: string;
  concept: string;
  conceptTitle?: string;
  type: string;
  multi?: boolean;
  lesson_only?: boolean;
  target_seconds?: number;
  hintCount?: number;
  prompt: string;
  options?: Array<{ id: string; text: string }>;
  buggy_line?: number;
  code?: string;
  fix_options?: Array<{ id: string; text: string; correct?: boolean }>;
  rubric?: Array<{ id: string; criterion: string; required: boolean }>;
}

export interface AnswerOptions {
  selected: string[];
  correct?: string[];
}

export interface RubricFeedbackItem {
  id: string;
  criterion: string;
  judgement?: 'met' | 'partial' | 'missing';
  required?: boolean;
}

export interface AttemptResponse extends Record<string, unknown> {
  activityCompleted?: boolean;
  reviewTitle?: string;
  answerOptions?: AnswerOptions;
  attemptId?: string;
  attemptNo?: number;
  correct?: number;
  outcome?: 'correct' | 'incorrect';
  feedback?: string;
  followUp?: boolean;
  rubric?: RubricFeedbackItem[];
  retryAllowed?: boolean;
  xpAwarded?: number;
  step?: { conceptId: string; pointId: string; title: string };
  exemplar?: string;
  solution?: string;
  status?: string;
  correctAnswer?: string;
  yourAnswer?: string;
}

export type ExercisePayload = ClientExercise;
