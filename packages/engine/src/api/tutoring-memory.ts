export const tutoringApproaches = [
  'worked_example',
  'guiding_questions',
  'visual_explanation',
  'analogy',
  'direct_explanation',
] as const;

export const studyMemoryKinds = ['approach', 'misconception', 'handoff'] as const;
export const studyMemoryTopicLimit = 160;

export function studyMemoryTopicLabel(title: string) {
  const label = title.trim() || 'Study session';
  if (label.length <= studyMemoryTopicLimit) return label;
  // Keep a complete character if the UTF-16 length limit splits a surrogate pair.
  const prefix = label.slice(0, studyMemoryTopicLimit - 1).replace(/[\uD800-\uDBFF]$/u, '');
  return `${prefix.trimEnd()}…`;
}

export type TutoringApproach = (typeof tutoringApproaches)[number];
export type StudyMemoryKind = (typeof studyMemoryKinds)[number];
export type StudyMemoryFeedback = 'helpful' | 'unhelpful';
export type MemorySource = 'mcp' | 'web' | 'engine';

export interface TutoringPreferences {
  exampleOrder?: 'example_first' | 'quiz_first';
  hintStyle?: 'one_nudge' | 'worked_steps';
  checkReasoningBeforeSubmit?: boolean;
  reviewQuietHours?: { start: string; end: string };
  teachingNotes?: string;
}

export interface TutoringOverride {
  id: string;
  preferences: Omit<TutoringPreferences, 'reviewQuietHours'>;
  sessionId: string | null;
  expiresAt: string | null;
}

export type StudyMemoryNote = {
  topic: string;
  summary: string;
  conceptId?: string;
  courseId?: string;
  sessionId?: string;
} & (
  | { kind: 'approach'; approach: TutoringApproach }
  | { kind: 'misconception' }
  | { kind: 'handoff'; nextStep: string }
);

export interface TutoringMemoryRequest {
  id?: string;
  topic?: string;
  conceptId?: string;
  courseId?: string;
  sessionId?: string;
  sourceSessionId?: string;
  cursor?: string;
  query?: string;
  kind?: StudyMemoryKind;
}

export type TutoringMemoryUpdate =
  | {
      action: 'set_preferences';
      preferences: { [K in keyof TutoringPreferences]?: TutoringPreferences[K] | null };
    }
  | { action: 'pause_reviews'; until: string }
  | { action: 'resume_reviews' }
  | {
      action: 'set_override';
      preferences: TutoringOverride['preferences'];
      until: string;
      sessionId?: string;
    }
  | { action: 'forget_override'; id: string }
  | {
      action: 'save_memory';
      id?: string;
      creationId?: string;
      expectedUpdatedAt?: string;
      memory: StudyMemoryNote;
    }
  | { action: 'rate_memory'; id: string; expectedUpdatedAt: string; feedback: StudyMemoryFeedback }
  | { action: 'forget_memory'; id: string }
  | { action: 'clear_memory' };

export type StudyMemory = StudyMemoryNote & {
  sessionResumable?: boolean;
  createdVia: MemorySource;
  id: string;
  createdAt: string;
  updatedAt: string;
  feedback: StudyMemoryFeedback | null;
};
export type TutoringMemoryPayload = {
  preferences: TutoringPreferences;
  effectivePreferences: TutoringPreferences;
  overrides: TutoringOverride[];
  nextCursor: string | null;
  reviewsPaused: boolean;
  reviewsPausedUntil: string | null;
  timeZone: string;
  memories: StudyMemory[];
  suggestedApproaches: TutoringApproach[];
  approachEvidence: { approach: TutoringApproach; helpfulDays: number; memoryIds: string[] }[];
};
