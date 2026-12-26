import type { AnswerOptions, RubricFeedbackItem } from './exercises.js';

export interface TodayPayload {
  tutorEnabled: boolean;
  needsCourseChoice: boolean;
  courseStart: { courseId: string | null; needed: boolean; placementRunId: string | null };
  studyCourses: Array<{
    id: string;
    title: string;
    subjectId?: string;
    topicsDone: number;
    topicsTotal: number;
    unitTitle: string;
  }>;
  objective: string;
  courseTitle: string;
  unitTitle: string;
  unit: number;
  dueReviews: number;
  budgetMinutes: number;
  quizOffer?: { xpBalance: number; plannedMinutes: number | null; active: boolean };
  sessionKind: 'weekday' | 'saturday' | 'sunday';
  activeSessionId: string | null;
  deferredReviewId?: string;
  reviewsPaused?: boolean;
  plan: {
    activities: Array<{
      kind: string;
      conceptId?: string | null;
      courseId?: string;
      conceptTitle?: string | null;
      reviewTopics?: Array<{ conceptId: string; title: string }>;
      allReviewTopics?: Array<{ conceptId: string; title: string }>;
      plannedMinutes: number;
      reason: { summary: string };
    }>;
  };
}

export interface SessionActivity {
  id: string;
  idx: number;
  kind: string;
  conceptId?: string | null;
  conceptTitle?: string | null;
  reviewTopics?: Array<{ conceptId: string; title: string }>;
  allReviewTopics?: Array<{ conceptId: string; title: string }>;
  projectId?: string | null;
  exerciseIds: string[];
  exerciseId?: string;
  /** Recorded attempts for unfinished exercises, keyed by exercise ID. */
  exerciseAttemptCounts?: Record<string, number>;
  plannedMinutes: number;
  status: string;
  lessonAvailable?: boolean;
  multistepId?: string;
  multistep?: {
    title: string;
    context: string;
    partNumber: number;
    partCount: number;
    conceptId: string;
    conceptTitle: string;
    lessonAvailable: boolean;
  };
  lessonRunner?: boolean;
  lessonQuiz?: boolean;
  lastAttempt?: {
    exerciseId?: string;
    status?: string;
    correct?: number;
    outcome?: 'correct' | 'incorrect';
    attemptNo?: number;
    followUp?: boolean;
    retryAllowed?: boolean;
    xpAwarded?: number;
    feedback?: string;
    rubric?: RubricFeedbackItem[];
    exemplar?: string;
    solution?: string;
    correctAnswer?: string;
    yourAnswer?: string;
    answerOptions?: AnswerOptions;
  } | null;
  startedAt?: string | null;
  progress: {
    lessonViewed?: boolean;
    lessonRunnerContinued?: boolean;
    finalQuestionContinued?: boolean;
    quizContinued?: boolean;
    completedExerciseIds?: string[];
    outcomes?: Record<string, 'correct' | 'incorrect'>;
  };
}

export interface ActiveSessionPayload {
  id: string;
  activities: Array<Pick<SessionActivity, 'kind' | 'conceptId' | 'status'>>;
}

export interface SessionPayload {
  status: 'planned' | 'active' | 'completed' | 'abandoned';
  resumeTopicId?: string;
  reviewsPaused?: boolean;
  activities: SessionActivity[];
  current: {
    activityId?: string;
    deferredReviewId?: string;
    completedFinalId?: string;
    openableIds: string[];
  };
  returnCourse?: string;
  quizFollowUp?: string;
  plannedMinutes: number;
  startedAt?: string;
  serverNow?: string;
  tutorEnabled: boolean;
  xp: {
    session: number;
    today: number;
    goal: number;
    activityResults?: Array<{
      id: string;
      amount: number;
      reason: 'perfect_bonus' | 'rushed_answers';
    }>;
  };
}
