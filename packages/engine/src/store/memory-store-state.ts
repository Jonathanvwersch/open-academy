import type { TutoringOverride } from '../api/tutoring-memory.js';
import type { Dimension } from '../course/schemas.js';
import type { TopicSpeedEvidence } from '../memory/speed.js';
import type { MasteryRecord } from '../memory/types.js';
import type {
  Attempt,
  AttemptQuery,
  Enrollment,
  HintEventInput,
  Settings,
  XpEvent,
} from './core-store.js';
import type {
  CourseProjectProgress,
  CourseProjectSubmission,
  CourseStore,
  PaperProgressRecord,
} from './course-store.js';
import type { TimedQuizItem, TimedQuizRun } from './flow-store.js';
import type { OpenRemediationFlag, StoredMasteryEvent, StoredReviewCard } from './learner-store.js';
import type {
  FlagQuery,
  LessonProblem,
  LessonQuizAttempt,
  LessonQuizItem,
  LessonRun,
  ReviewLogEntry,
} from './lesson-store.js';
import type { DiagnosticRun, PlacementGrant } from './placement-review-store.js';
import type { Activity, RemediationFlag, SchedulerFacts, Session } from './session-store.js';
import type { StoredStudyMemory } from './tutoring-memory-store.js';

export type MemoryLearnerStore = CourseStore & {
  addRemediationFlag(
    learnerId: string,
    flag: { conceptId: string; targetPrereqId: string | null; createdAt?: Date },
  ): OpenRemediationFlag;
  resolveRemediationFlag(learnerId: string, id: string): void;
};

export type LearnerState = {
  reviewPausedUntil: Date | null;
  tutoringOverrides: Map<string, TutoringOverride>;
  studyMemories: Map<string, StoredStudyMemory>;
  mastery: Map<string, MasteryRecord>;
  topicSpeed: Map<string, TopicSpeedEvidence>;
  events: StoredMasteryEvent[];
  cards: Map<string, StoredReviewCard>;
  reviewLogs: ReviewLogEntry[];
  diagnosticRuns: Map<string, DiagnosticRun>;
  placementGrants: Map<string, PlacementGrant>;
  flags: Map<string, RemediationFlag>;
  attempts: Attempt[];
  xpEvents: Map<string, XpEvent>;
  enrollments: Map<string, Enrollment>;
  sessions: Map<string, Session>;
  activities: Map<string, Activity>;
  lessonRuns: Map<string, LessonRun>;
  lessonProblems: Map<string, LessonProblem>;
  lessonQuizAttempts: Map<string, LessonQuizAttempt>;
  lessonQuizItems: Map<string, LessonQuizItem>;
  timedQuizRuns: Map<string, TimedQuizRun>;
  timedQuizItems: Map<string, TimedQuizItem[]>;
};

export type Hint = {
  exerciseId: string;
  activityId: string | null;
  createdAt: Date;
  level: number;
  id?: string;
  source?: HintEventInput['source'];
  text?: string;
};
type SeededProjections = Pick<SchedulerFacts, 'lessonRuns' | 'paperProgress'> & {
  projectProgress?: CourseProjectProgress[];
};
type SeededProjectSubmission = CourseProjectSubmission;

export type MemorySeed = {
  settings?: ReadonlyMap<string, Settings>;
  hints?: ReadonlyMap<string, readonly Hint[]>;
  projectSubmissions?: ReadonlyMap<string, readonly SeededProjectSubmission[]>;
  schedulerProjections?: ReadonlyMap<string, SeededProjections>;
};

/** A transaction and its parent share each learner until either needs a mutable reference. */
export class LearnerSnapshots {
  private readonly owned = new Set<string>();
  constructor(private readonly states = new Map<string, LearnerState>()) {}

  fork() {
    this.owned.clear();
    return new LearnerSnapshots(new Map(this.states));
  }

  get(id: string) {
    let state = this.states.get(id);
    if (state && !this.owned.has(id)) {
      state = structuredClone(state);
      this.set(id, state);
    }
    return state;
  }

  set(id: string, state: LearnerState) {
    this.states.set(id, state);
    this.owned.add(id);
  }

  // Cross-learner uniqueness and ownership checks only inspect these values.
  values() {
    return this.states.values();
  }
  entries() {
    return this.states.entries();
  }

  *mutableEntries() {
    for (const id of this.states.keys()) {
      const state = this.get(id);
      if (state) yield [id, state] as const;
    }
  }
}

export type StoreState = {
  learners: LearnerSnapshots;
  settings: Map<string, Settings>;
  hints: Map<string, readonly Hint[]>;
  projectSubmissions: Map<string, readonly SeededProjectSubmission[]>;
  paperProgress: Map<string, Map<string, PaperProgressRecord>>;
  revisions: Map<string, number>;
  schedulerProjections: Map<string, SeededProjections>;
};

export type IdCounters = {
  cardCount: number;
  masteryEventCount: number;
  reviewLogCount: number;
  hintEventCount: number;
  diagnosticCount: number;
  grantCount: number;
  flagCount: number;
  xpCount: number;
  sessionCount: number;
  activityCount: number;
  projectSubmissionCount: number;
  seededSubmissionIds: Set<string>;
  lessonRunCount: number;
  lessonProblemCount: number;
  lessonQuizCount: number;
  lessonQuizItemCount: number;
  timedQuizCount: number;
};

export type MemoryStoreContext = {
  data: StoreState;
  ids: IdCounters;
  assertOpen: () => void;
  markWrite: (learnerId: string) => void;
  stateFor: (learnerId: string) => LearnerState;
  matchingFlags: (learnerId: string, query: FlagQuery) => RemediationFlag[];
  assertAttemptExists: (id: string | null | undefined) => void;
};

export type MemoryStoreMethods = Partial<MemoryLearnerStore> & ThisType<MemoryLearnerStore>;

const modeOrder: Attempt['mode'][] = ['practice', 'assessment', 'diagnostic', 'review'];

export function compareAttempts(
  order: AttemptQuery['order'],
  left: Attempt,
  right: Attempt,
): number {
  const time = left.createdAt.getTime() - right.createdAt.getTime();
  const ordinal = left.attemptNo - right.attemptNo;
  switch (order) {
    case 'unordered':
      return 0;
    case 'scheduler':
      return (
        -time ||
        compare(left.exerciseId, right.exerciseId) ||
        -ordinal ||
        right.correct - left.correct ||
        modeOrder.indexOf(left.mode) - modeOrder.indexOf(right.mode) ||
        compare(left.id, right.id)
      );
    case 'activity_attempt_no':
      return ordinal;
    case 'review_chronological':
      return time || ordinal;
    case 'final_evidence':
      return -time || -ordinal;
    default:
      return -time;
  }
}

export function compare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function compareConceptDimension(
  left: { conceptId: string; dimension: Dimension },
  right: { conceptId: string; dimension: Dimension },
): number {
  return compare(left.conceptId, right.conceptId) || compare(left.dimension, right.dimension);
}

export function applyPatch<T extends object>(row: T, patch: Partial<NoInfer<T>>): T {
  return structuredClone({
    ...row,
    ...Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)),
  });
}
