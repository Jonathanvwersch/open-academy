export interface StreakPayload {
  current: number;
  longest: number;
  activeDays: number;
  lastActiveDate: string | null;
  todayComplete: boolean;
  days: Array<{ date: string; complete: boolean }>;
}

export type ProgressMasteryState =
  | 'not_assessed'
  | 'introduced'
  | 'assisted'
  | 'independent'
  | 'retained';

export interface ProgressCoursePayload {
  current?: boolean;
  id: string;
  title: string;
  topicsDone: number;
  topicsTotal: number;
  masteryCounts: Record<ProgressMasteryState, number>;
  lessonsComingSoon: number;
  skillMap?: string;
  skills?: Array<{
    id: string;
    label: string;
    level: 0 | 1 | 2 | 3 | 4 | 5;
    labelText: string;
    teachingMode?: 'explain' | 'faded' | 'socratic';
    previousLevel?: 0 | 1 | 2 | 3 | 4 | 5 | null;
  }>;
}

export interface ProgressSubjectPayload {
  id: string;
  title: string;
  courses: ProgressCoursePayload[];
}

export interface ProgressPayload {
  topicsDone: number;
  topicsTotal: number;
  studyTimeHours: number;
  subjects: ProgressSubjectPayload[];
  streakDays: number;
  streak: StreakPayload;
}
