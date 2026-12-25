import type { Card } from 'ts-fsrs';
import type { MasteryRecord } from '../memory/types.js';

export type ActivityKind =
  | 'review'
  | 'diagnostic'
  | 'learn'
  | 'practice'
  | 'remediate'
  | 'quick_check'
  | 'transfer'
  | 'lab'
  | 'reflect'
  | 'teachback'
  | 'mixed_quiz'
  | 'paper'
  | 'multistep';
export interface PriorityTerms {
  goal: number;
  week_fit: number;
  project: number;
  unlock: number;
  gap: number;
  review: number;
  cost: number;
}

export interface ActivityReason {
  courseId?: string;
  multistepId?: string;
  topicIds?: string[];
  terms: PriorityTerms;
  summary: string;
}
export interface PlannedActivity {
  kind: ActivityKind;
  conceptId?: string | null;
  projectId?: string;
  exerciseIds: string[];
  plannedMinutes: number;
  reason: ActivityReason;
  status?: 'planned' | 'in_progress' | 'completed' | 'skipped';
}

export interface SchedulerState {
  topicSpeeds?: Record<string, number>;
  pendingQuiz?: { plannedMinutes: number };
  multistepsAllowed?: boolean;
  reviewsPaused?: boolean;
  timezone?: string;
  activeCourseId: string | null;
  nextStudyCourseId?: string;
  studyCourseIds: string[];
  focusSubjectId?: string;
  recentLearnMinutesByConcept: Record<string, number>;
  mastery: MasteryRecord[];
  cards: Array<{
    conceptId: string;
    dimension: MasteryRecord['dimension'];
    dueAt: string;
    fsrs?: Card;
    retrievability?: number;
  }>;
  reviewedTodayConceptIds: string[];
  completedReviewRatingsToday?: Array<{ conceptId: string; rating: number }>;
  recentAttempts: Array<{
    conceptId: string;
    exerciseId: string;
    dimension?: MasteryRecord['dimension'];
    correct: number;
    itemRole: string;
    createdAt: string;
  }>;
  exerciseLastSeen: ReadonlyMap<string, number>;
  recallAttempts?: Array<{
    exerciseId: string;
    correct: number;
    createdAt: string;
  }>;
  remediationFlags: Array<{
    conceptId: string;
    targetPrereqId?: string | null;
    status?: 'open' | 'resolved';
  }>;
  projectProgress: Array<{ projectId: string; status: string }>;
  completedPaperIds: string[];
  startDate: string;
  currentProjectId?: string;
  inProgressConceptId?: string;
  actualEstimateRatio?: number;
  usedExerciseIds?: string[];
  lessonRuns?: Array<{
    conceptId: string;
    status: 'in_progress' | 'needs_retry' | 'quiz' | 'completed';
    startedAt?: string | Date;
    retryAfter?: string | Date | null;
  }>;
  multistepCompletions?: Array<{ multistepId: string; completedAt: string | Date }>;
}

export interface SessionPlan {
  activities: PlannedActivity[];
  reasons: ActivityReason[];
}

export interface Candidate {
  activity: PlannedActivity;
  score: number;
  adjustedMinutes: number;
  newConcept: boolean;
  remediation?: boolean;
  courseId?: string;
}

export type ReviewSelectionResult =
  | 'selected'
  | 'selected:overdue'
  | 'covered'
  | 'not_candidate:reviewsPaused'
  | 'not_candidate:reviewedToday'
  | 'not_candidate:stub'
  | 'not_candidate:focusFilter'
  | 'not_candidate:noEligibleExercise'
  | 'not_candidate:excludedByReplan'
  | 'rejected:reviewMinuteCap'
  | 'rejected:budget'
  | 'rejected:maxActivities'
  | 'rejected:usesSelectedExercise'
  | 'rejected:selectedConceptConflict'
  | 'rejected:other';

export interface ReviewSelectionExplanation {
  conceptId: string;
  result: ReviewSelectionResult;
  coveringConceptId?: string;
  exerciseIds: string[];
  exerciseDimensions: string[];
  candidateMinutes?: number;
  selectionOrder?: number;
  reviewMinutes: number;
  reviewCap: number;
  usedMinutes: number;
  budget: number;
  plannedActivityCount: number;
}

export type ReviewSelectionTrace = {
  results: Map<string, ReviewSelectionResult>;
  coveringConceptIds: Map<string, string>;
  exerciseIds: Map<string, string[]>;
  selectedExerciseIds: Map<string, string[]>;
  candidateMinutes: Map<string, number>;
  selectionOrder: string[];
  metrics: Map<
    string,
    Pick<
      ReviewSelectionExplanation,
      'reviewMinutes' | 'reviewCap' | 'usedMinutes' | 'budget' | 'plannedActivityCount'
    >
  >;
  finalMetrics?: Pick<
    ReviewSelectionExplanation,
    'reviewMinutes' | 'reviewCap' | 'usedMinutes' | 'budget' | 'plannedActivityCount'
  >;
};
