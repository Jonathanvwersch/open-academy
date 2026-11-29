export const SCHEDULER_CONFIG = {
  weights: { goal: 1, week_fit: 1, project: 1, unlock: 1, gap: 1, review: 1, cost: 1 },
  weekday: {
    reviewBudgetRatio: 0.3,
    maxNewConcepts: 2,
    maxActivities: 6,
    mixedReviewTopics: 3,
  },
  repeatWindowDays: 7,
  consolidationMinutes: 5,
  multistep: {
    repeatDays: 30,
    minimumDueTopics: 2,
    maxPerSession: 1,
    extraMinutes: 2,
  },
} as const;

export const MULTISTEP_REPEAT_DAYS = SCHEDULER_CONFIG.multistep.repeatDays;
