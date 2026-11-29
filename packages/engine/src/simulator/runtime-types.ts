import type { SessionActivity } from '../api/sessions.js';
import type { ImplicitRepetitionTraceEvent } from '../memory/mastery-service.js';
import type { MasteryState } from '../memory/types.js';
import type { SimulatorAudit } from './audit.js';
import type { PlacementAuditState } from './placement.js';
import type { SimulationProfile } from './profiles.js';
import type {
  LessonHaltEvent,
  LessonRetryEvent,
  ProfileSimulationReport,
  RemedialReviewEvent,
  RemediationFlagEvent,
  SimulationPlanEvidence,
  SimulationViolationEvidence,
} from './report-types.js';

export interface SimActivity extends SessionActivity {
  projectId?: string;
  paperId?: string;
}

export const isReviewActivity = (activity: Pick<SimActivity, 'kind'>) =>
  activity.kind === 'review' || activity.kind === 'multistep';

export interface LearnerProgress {
  masteryByKey: Map<string, { state: MasteryState; inferred: boolean }>;
  lessonRuns: Array<{
    conceptId: string;
    status: 'in_progress' | 'needs_retry' | 'quiz' | 'completed';
    retryAfter?: Date | null;
    haltedAt?: Date | null;
  }>;
  remediationFlags: Array<{ conceptId: string; targetPrereqId: string }>;
  placedOut: Set<string>;
}

export interface P28AuditLike {
  speed(conceptId: string): number;
  speeds(): Map<string, number>;
  audit(
    audit: SimulatorAudit,
    runtime: ProfileRuntime,
    userId: string,
    now: Date,
    timeZone: string,
    day: number,
    trace: readonly ImplicitRepetitionTraceEvent[],
  ): Promise<void>;
}

export interface ProfileRuntime {
  profile: SimulationProfile;
  seed: number;
  report: ProfileSimulationReport;
  violationKeys: Set<string>;
  offeredProjectKeys: Set<string>;
  lastPracticed: Map<string, number>;
  choiceStartability: Map<string, boolean>;
  answered: number;
  wrongAnswers: number;
  weakPrereqs: string[];
  completedRemedialReviews: Set<string>;
  lastHaltedPointIndex: Map<string, number>;
  haltEvents: LessonHaltEvent[];
  remediationFlagEvents: RemediationFlagEvent[];
  remedialReviewEvents: RemedialReviewEvent[];
  retryEvents: LessonRetryEvent[];
  postRetryCompletionEvents: LessonRetryEvent[];
  checkedReviewLogIds: Set<string>;
  pendingP18: Array<{ day: number; conceptId: string; sourceConceptId: string }>;
  openFlagKeys: Set<string>;
  awaitingRetryStart: Set<string>;
  retriedConcepts: Set<string>;
  completedAfterRetryConcepts: Set<string>;
  noProgressHalts: Map<
    string,
    { day: number; targetPrereqIds: string[]; reviewed: boolean; violationReported?: boolean }
  >;
  overdueRetryReported: Set<string>;
  activityKeyById: Map<string, string>;
  decisionAttempts: Map<string, number>;
  violationEvidenceContext: SimulationViolationEvidence;
  planEvidenceByDay: Map<number, SimulationPlanEvidence[]>;
  activeBehaviors: SimulationViolationEvidence['behaviors'];
  reviewActivityDimensionOrder: Map<string, Map<string, number>>;
  reviewActivityAttemptIndex: Map<string, number>;
  placement: PlacementAuditState;
  p28Audit: P28AuditLike;
}
