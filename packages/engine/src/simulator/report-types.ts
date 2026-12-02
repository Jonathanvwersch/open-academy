import type { ContentIndex } from '../course/types.js';
import type { ImplicitRepetitionTraceEvent } from '../memory/mastery-service.js';
import type { ReviewSelectionExplanation } from '../planner/types.js';
import type { SimulationPlacementGrantEvidence } from './placement.js';
import type { SimulationProfile } from './profiles.js';

export type InvariantId =
  | 'P1'
  | 'P2'
  | 'P3'
  | 'P4'
  | 'P5'
  | 'P6'
  | 'P7'
  | 'P8'
  | 'P9'
  | 'P10'
  | 'P11'
  | 'P12'
  | 'P13'
  | 'P14'
  | 'P15'
  | 'P16'
  | 'P17'
  | 'P18'
  | 'P19'
  | 'P20'
  | 'P21'
  | 'P22'
  | 'P23'
  | 'P28'
  | QuizInvariant;

export type QuizInvariant = 'P24' | 'P25' | 'P26' | 'P27';
export type CheckedInvariantId =
  | 'P13'
  | 'P14'
  | 'P15'
  | 'P16'
  | 'P17'
  | 'P18'
  | 'P19'
  | 'P20'
  | 'P21'
  | 'P22'
  | 'P23'
  | 'P28'
  | QuizInvariant;
export type CheckedInvariantCounts = Record<CheckedInvariantId, number>;

export interface SimulationViolation {
  profile: SimulationProfile;
  day: number;
  invariant: InvariantId;
  entityId: string;
  courseId?: string;
  conceptId?: string;
  projectId?: string;
  missingAncestors: string[];
  startable?: boolean;
  details?: string;
  evidence: SimulationViolationEvidence;
}

export interface SimulationPlanEvidence {
  label: string;
  method: 'POST';
  path: string;
  requestBody: { budgetMinutes?: number; focusConceptId?: string };
  budgetMinutes: number;
  activities: Array<{
    activityId?: string;
    kind: string;
    conceptId?: string | null;
    projectId?: string;
    exerciseIds: string[];
    plannedMinutes: number;
    status?: string;
  }>;
  schedulerExplanations: ReviewSelectionExplanation[];
  retryDecisions: SimulationRetryDecisionEvidence[];
  behaviors: SimulationViolationEvidence['behaviors'];
  reviewCapMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
  remainingReviewCapMinutes: number;
}

export interface SimulationCardEvidence {
  cardId: string;
  conceptId: string;
  dimension: string;
  dueAt: string;
  state: number | null;
  lastReviewAt: string | null;
}

export interface SimulationLessonRunEvidence {
  conceptId: string;
  status: string;
  retryAfter?: string | null;
}

export interface SimulationRetryDecisionEvidence {
  conceptId: string;
  retryAfter: string;
  retryAfterPassed: true;
  overduePriority: boolean;
  eligible: boolean;
  candidateMinutes: number | null;
  preservedInProgressMinutes: number;
  reservedDueReviewMinutes: number;
  remainingCapacityMinutes: number;
  fitsRemainingCapacity: boolean | null;
  priorityRetryMinutes: number;
  priorityResumedLessonMinutes: number;
  priorityFocusLessonMinutes: number;
  remainingAfterSchedulerPriorityMinutes: number;
  fitsSchedulerCapacity: boolean;
  reservedDueReviews: Array<{
    conceptId: string;
    plannedMinutes: number;
    status?: string;
    explanationResult?: string;
    candidateMinutes?: number;
    reviewCap?: number;
    reviewMinutes?: number;
    overdueBypass: boolean;
  }>;
  selectedInstead: Array<{
    kind: string;
    conceptId: string | null;
    plannedMinutes: number;
    status?: string;
    retryStatus?: string;
    retryAfter?: string | null;
    overduePriority: boolean;
  }>;
}

export interface SimulationMasteryEvidence {
  conceptId: string;
  dimension: string;
  state: string;
  inferred: boolean;
}

export interface SimulationViolationEvidence {
  placementGrants?: SimulationPlacementGrantEvidence[];
  quiz?: Record<string, unknown>;
  beforeCards: SimulationCardEvidence[];
  afterCards: SimulationCardEvidence[];
  implicitRepetitionTrace: Array<ImplicitRepetitionTraceEvent & { activityOrder: number | null }>;
  prerequisiteResetEvidence: Array<{
    sourceCardId: string;
    sourceConceptId: string;
    sourceOrder: number;
    candidateCardIds: string[];
    eligibleCardIds: string[];
    selectedCardId: string | null;
  }>;
  activityLogs: Array<{
    cardId: string;
    conceptId: string;
    dimension?: string;
    rating: string;
    previousLog: { rating: string; createdAt: string } | null;
  }>;
  mastery: SimulationMasteryEvidence[];
  schedulerExplanations: ReviewSelectionExplanation[];
  budgetMinutes: number | null;
  reviewCapMinutes: number | null;
  usedMinutes: number | null;
  remainingMinutes: number | null;
  remainingReviewCapMinutes: number | null;
  behaviors: {
    B1BudgetMinutes: number | null;
    B2FocusConceptId: string | null;
    B3PartialExplain: boolean | null;
    B4Replan: boolean | null;
  };
  retryDecisions: SimulationRetryDecisionEvidence[];
  planActivities: SimulationPlanEvidence['activities'];
  lessonRuns: SimulationLessonRunEvidence[];
  planHistory: Array<{
    day: number;
    courseId: string | null;
    plans: SimulationPlanEvidence[];
    lessonRunStatuses: SimulationLessonRunEvidence[];
  }>;
}

export interface DailySimulationStats {
  day: number;
  date: string;
  courseId: string | null;
  studied: boolean;
  lessons: number;
  reviews: number;
  reviewAttempts: number;
  explicitReviews: number;
  positiveImplicitCredits: number;
  negativeImplicitCredits: number;
  coveredSkips: number;
  newTopicsCompleted: number;
  offers: SimulatedSessionOffer[];
  courseTopics: DailyCourseTopicState[];
  plans: SimulationPlanEvidence[];
  lessonRunStatuses: SimulationLessonRunEvidence[];
}

export interface SimulatedSessionOffer {
  kind: string;
  conceptId?: string;
  projectId?: string;
  paperId?: string;
  reviewTopics?: Array<{ conceptId: string; title: string }>;
}

export interface DailyCourseTopicState {
  conceptId: string;
  title: string;
  status: string;
  missingPrereqs: Array<{ id: string; title: string }>;
  retry?: { after: string | null; reviewFirst: Array<{ id: string; title: string }> };
}

export interface LessonHaltEvent {
  day: number;
  conceptId: string;
  pointId: string;
  noProgress: boolean;
}

export interface RemediationFlagEvent {
  day: number;
  conceptId: string;
  prerequisiteId: string;
}

export interface RemedialReviewEvent {
  day: number;
  conceptId: string;
  prerequisiteId: string;
}

export interface LessonRetryEvent {
  day: number;
  conceptId: string;
}

export interface GapLessonTimeline {
  conceptId: string;
  title: string;
  haltDays: number[];
  retryDays: number[];
  flagsOpened: Array<{ day: number; prerequisiteId: string }>;
  prereqsReviewed: Array<{ day: number; prerequisiteId: string }>;
  completionDays: number[];
}

export interface RemediationSimulationReport {
  totals: {
    halts: number;
    noProgressHalts: number;
    remediationFlagsOpened: number;
    remedialReviewsCompleted: number;
    retriesStarted: number;
    lessonsCompletedAfterRetry: number;
  };
  halts: LessonHaltEvent[];
  flagsOpened: RemediationFlagEvent[];
  remedialReviewsCompleted: RemedialReviewEvent[];
  retriesStarted: LessonRetryEvent[];
  lessonsCompletedAfterRetry: LessonRetryEvent[];
  gapTimeline?: GapLessonTimeline[];
}

export interface CourseSimulationSummary {
  courseId: string;
  title: string;
  startedDay: number | null;
  finishedDay: number | null;
  daysToFinish: number | null;
}

export interface SimulatedOffer {
  day: number;
  courseId: string;
  projectId: string;
}

export interface SimulatedPaper {
  day: number;
  courseId: string;
  paperId: string;
}

export interface ProfileSimulationReport {
  quizEvidence?: Array<{
    day: number;
    invariant: QuizInvariant;
    evidence: Record<string, unknown>;
  }>;
  profile: SimulationProfile;
  seed: number;
  dayCap: number;
  daysSimulated: number;
  finishedAllCourses: boolean;
  scenarioTarget?: { courseId: string; conceptId: string; prerequisiteId: string };
  graphChangeDay?: number;
  courses: CourseSimulationSummary[];
  dailyStats: DailySimulationStats[];
  projectsOffered: SimulatedOffer[];
  papersRecorded: SimulatedPaper[];
  remediation: RemediationSimulationReport;
  p11CheckedEvents: number;
  p11AmbiguousEvents: number;
  p28: {
    successfulReviewsChecked: number;
    initialSchedulesChecked: number;
    positiveTargetsChecked: number;
    slowTargetsGated: number;
    topicsBelowOne: number;
    topicsAboveOne: number;
  };
  checkedCounts: CheckedInvariantCounts;
  totals: {
    lessonsPerDayMean: number;
    lessonsPerDayMax: number;
    reviewsPerDayMean: number;
    reviewsPerDayMax: number;
    explicitReviews: number;
    positiveImplicitCredits: number;
    negativeImplicitCredits: number;
    coveredSkips: number;
    answers: number;
    wrongAnswers: number;
    wrongPercent: number;
    activityPenalties: number;
  };
  violationCounts: Record<InvariantId, number>;
  violations: SimulationViolation[];
}

export interface LearnerSimulationReport {
  generatedAt: string;
  timeZone: string;
  dayCap: number;
  runtimeMs: number;
  profiles: ProfileSimulationReport[];
  skippedProfiles: Array<{ profile: SimulationProfile; reason: string }>;
}

export interface LearnerSimulationOptions {
  profiles: SimulationProfile[];
  days: number;
  courseIds?: string[];
  scenarioContent?: ContentIndex;
  timeZone?: string;
  startDate?: string;
  onProgress?: (message: string) => void;
}
