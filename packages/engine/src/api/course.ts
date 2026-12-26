import type { StreakPayload } from './progress.js';
import type { TodayPayload } from './sessions.js';

export type CourseEnrollmentStatus = 'active' | 'paused' | 'completed';

export type CourseTopicStatus = CourseTopic['status'];

export interface StudyMapPayload {
  groups: Array<{
    id: string;
    title: string;
    kind: 'course' | 'foundations';
    sharedTopicGroupIds: string[];
  }>;
  nodes: Array<{
    id: string;
    title: string;
    groupId: string;
    status: CourseTopicStatus;
    placedOut: boolean;
    lessonAvailable: boolean;
    missingPrereqTitles: string[];
  }>;
  edges: Array<{ from: string; to: string }>;
}

export interface CourseCatalogPayload {
  activeCourseId?: string;
  subjects: Array<{
    id: string;
    title: string;
    courses: Array<{
      id: string;
      title: string;
      description: string;
      topicsDone: number;
      topicsTotal: number;
      status: 'not_started' | CourseEnrollmentStatus;
      lastStudiedAt: number | null;
      startNeeded: boolean;
    }>;
  }>;
}

export interface LearnPayload {
  streak: StreakPayload;
  today: Pick<
    TodayPayload,
    | 'needsCourseChoice'
    | 'courseStart'
    | 'sessionKind'
    | 'studyCourses'
    | 'deferredReviewId'
    | 'reviewsPaused'
  > & {
    studyFinish: { atPace: string | null; atGoal: string | null };
  };
  activeSubjects: Array<{ id: string; title: string; hasLessons: boolean }>;
  focusSubjectId: string | null;
  dueReviewsOutsideFocus: number;
  upNext: UpNextPayload;
  xp: {
    total: number;
    today: number;
    goal: number;
    week: Array<{ date: string; xp: number; goal: number }>;
  };
  course: {
    title: string;
    percentComplete: number;
    topicsDone: number;
    topicsTotal: number;
    estimatedFinish: string | null;
    estimatedFinishAtGoal: string | null;
  };
  studyCourses: Array<{
    id: string;
    title: string;
    subjectId: string;
    topicsDone: number;
    topicsTotal: number;
    unitTitle: string;
    estimatedFinish?: string | null;
    estimatedFinishAtGoal: string | null;
  }>;
  tasks: Array<{
    id: string;
    activityKind: string;
    inProgress?: boolean;
    label: 'Lesson' | 'Review' | 'Practice' | 'Project' | 'Quiz';
    conceptId?: string;
    reviewTopics?: Array<{ conceptId: string; title: string }>;
    reason?: string;
    title: string;
    xp: number;
    lessonProgress?: {
      percent: number;
      next?: { kind: 'step'; number: number } | { kind: 'explain' | 'quiz' };
    };
    prerequisites: Array<{ id: string; title: string; done: boolean }>;
  }>;
  choices: Array<{
    conceptId: string;
    title: string;
    xp: number;
    recommended: boolean;
  }>;
  doneToday: Array<{
    activityId: string;
    label: string;
    title: string;
    reviewTopics?: Array<{ conceptId: string; title: string }>;
    xp: number;
    completedAt: string;
  }>;
  activeSessionId: string | null;
}

export interface CoursePayload {
  course: {
    id: string;
    title: string;
    description: string;
    entrySkills?: Array<{
      skill: string;
      topicId?: string;
      courseId?: string;
      demonstrated?: boolean;
    }>;
    outcomes?: string[];
    skillMap?: string;
  };
  courseStart: { courseId: string | null; needed: boolean; placementRunId: string | null };
  courses: Array<{
    id: string;
    title: string;
    description: string;
    topicsDone: number;
    topicsTotal: number;
    active: boolean;
    started: boolean;
  }>;
  currentUnit: number;
  buildsOn: Array<{ courseId: string; title: string; topicCount: number; remaining: number }>;
  foundations: CourseTopic[];
  units: Array<{
    unit: number;
    title: string;
    intro: string;
    project: {
      id: string;
      title: string;
      authored: boolean;
      available: boolean;
      status: 'not_started' | 'in_progress' | 'completed';
    } | null;
    papers: Array<{
      id: string;
      title: string;
      authors: string;
      year: number;
      estMinutes: number;
      status: 'not_started' | 'reading' | 'completed';
    }>;
    topics: CourseTopic[];
  }>;
}

export type CourseQueueStatus =
  | { kind: 'studying' }
  | { kind: 'after'; courseId: string; courseTitle: string }
  | { kind: 'waiting'; topicCount: number; courseTitles: string[] }
  | { kind: 'paused'; subjectTitle: string }
  | { kind: 'soon' }
  | { kind: 'done' };

export type CourseDetailPayload = CoursePayload & {
  status: 'not_started' | CourseEnrollmentStatus;
  suggestedNext: Array<{ id: string; title: string; reason: string }>;
  queue: CourseQueueStatus | null;
};

export interface CourseTopic {
  courseId?: string;
  number: string;
  conceptId: string;
  title: string;
  supplemental?: true;
  hasLesson: boolean;
  status: 'locked' | 'not_started' | 'in_progress' | 'quiz' | 'complete';
  retry?: {
    after: string | null;
    reviewFirst: Array<{ id: string; title: string }>;
  };
  placedOut: boolean;
  movedBack?: boolean;
  mastery:
    | 'Not started'
    | 'Attempted'
    | 'Familiar'
    | 'Proficient'
    | 'Baseline mastery'
    | 'Full mastery';
  skillLevel?: 0 | 1 | 2 | 3 | 4 | 5;
  skillLevelLabel?: string;
  nextReviewAt?: string;
  needs?: Array<{ id: string; title: string; quiz?: boolean }>;
  buildsOn: Array<{ id: string; title: string }>;
  leadsTo: Array<{ id: string; title: string }>;
  leadsToMore: number;
}

export interface UpNextPayload {
  upcoming: Array<{
    conceptId: string;
    courseId: string;
    courseTitle: string;
    title: string;
    unitTitle: string;
    date: string;
    dayLabel: string;
  }>;
  allSubjects: UpNextPayload['upcoming'] | null;
  finished: Array<{
    conceptId: string;
    courseId: string;
    courseTitle: string;
    title: string;
    unitTitle: string;
    date?: string;
  }>;
}
