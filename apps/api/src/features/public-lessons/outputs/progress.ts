import { z } from 'zod';
import { args, next, nextLesson, nextStep, savedWork, titled } from './common.js';
import { skillMap } from './skills.js';

const settings = z.object({
  dailyMinutes: z.record(z.string(), z.number()),
  tutorEnabled: z.boolean(),
  reviewsEnabled: z.boolean().optional(),
  quizTimeMultiplier: z.number(),
});
const continuation = {
  next: next.optional(),
  arguments: args.optional(),
  nextStep,
  followWith: next.optional(),
  nextLesson: nextLesson.optional(),
};
const selection = z.object({ courseId: z.string(), ...continuation, next, arguments: args });
const counts = { topicsDone: z.number(), topicsTotal: z.number() };
const course = titled.extend(counts);
const suggestions = z.array(titled.extend({ reason: z.string() }));
const subjects = (item: z.ZodType) => z.array(titled.extend({ courses: z.array(item) }));
const catalog = z.object({
  subjects: subjects(
    course.extend({
      description: z.string().optional(),
      status: z.string(),
      current: z.boolean(),
      lastStudiedAt: z.number().nullish(),
      startNeeded: z.boolean().optional(),
      suggestedNext: suggestions.optional(),
    }),
  ),
  suggestedNext: suggestions,
  ...continuation,
  ...savedWork,
});
const topic = z.looseObject({
  conceptId: z.string(),
  title: z.string(),
  number: z.string().optional(),
  hasLesson: z.boolean().optional(),
  status: z.string().optional(),
  placedOut: z.boolean().optional(),
  mastery: z.string().optional(),
  skillLevel: z.number().optional(),
  nextReviewAt: z.string().optional(),
  needs: z.array(titled.loose()).optional(),
  buildsOn: z.array(titled).optional(),
  leadsTo: z.array(titled).optional(),
});
const courseStart = z.object({
  courseId: z.string().nullable(),
  needed: z.boolean(),
  placementRunId: z.string().nullable(),
});
const detail = z.object({
  course: titled.extend({
    description: z.string(),
    entrySkills: z
      .array(
        z.object({
          skill: z.string(),
          topicId: z.string().optional(),
          courseId: z.string().optional(),
          demonstrated: z.boolean().optional(),
        }),
      )
      .optional(),
    outcomes: z.array(z.string()).optional(),
    skillMap: z.string().optional(),
  }),
  courseStart: courseStart.optional(),
  courses: z.array(
    course.extend({
      description: z.string(),
      active: z.boolean(),
      started: z.boolean(),
      current: z.boolean(),
      status: z.string(),
    }),
  ),
  currentUnit: z.number().optional(),
  buildsOn: z
    .array(
      z.object({
        courseId: z.string(),
        title: z.string(),
        topicCount: z.number(),
        remaining: z.number(),
      }),
    )
    .optional(),
  foundations: z.array(topic),
  units: z.array(
    z.object({
      unit: z.number().optional(),
      title: z.string().optional(),
      intro: z.string().optional(),
      project: titled.loose().nullish(),
      papers: z.array(titled.loose()).optional(),
      topics: z.array(topic),
    }),
  ),
  status: z.string(),
  current: z.boolean(),
  suggestedNext: suggestions,
  queue: z.looseObject({ kind: z.string() }).nullish(),
});
const reviewFields = {
  privateLessons: z
    .array(
      titled.extend({
        revision: z.number(),
        dueAt: z.string(),
        overdue: z.boolean(),
        next,
        arguments: args,
      }),
    )
    .optional(),
  skillReviews: z
    .object({
      dueNow: z.number(),
      practiced: z.number(),
      completed: z.number(),
      queue: z.array(
        z.object({
          dueOn: z.string(),
          diagnosticId: z.string(),
          skillId: z.string(),
          title: z.string(),
          label: z.string(),
          due: z.boolean(),
        }),
      ),
    })
    .optional(),
};
const privateLesson = titled.extend({
  seriesId: z.string().optional(),
  position: z.number().optional(),
});
const reviews = z.object({
  dueNow: z.number(),
  upcoming: z.array(z.object({ date: z.string(), count: z.number() })),
  topics: z.array(
    z.looseObject({
      conceptId: z.string(),
      title: z.string(),
      dueAt: z.string(),
      due: z.boolean(),
      dueInDays: z.number(),
      kinds: z.array(z.string()),
    }),
  ),
  ...reviewFields,
  ...continuation,
  nextLesson: z.union([nextLesson, privateLesson]).optional(),
  waitingLesson: nextLesson.optional(),
  waitingPrivateLesson: privateLesson.optional(),
  followWithArguments: args.optional(),
});
const plan = z.object({
  needsCourseChoice: z.boolean(),
  courseStart: courseStart.optional(),
  studyCourses: z.array(course.loose()),
  objective: z.string().optional(),
  courseTitle: z.string(),
  unitTitle: z.string(),
  unit: z.number().optional(),
  dueReviews: z.number(),
  budgetMinutes: z.number().optional(),
  quizOffer: z
    .object({ xpBalance: z.number(), plannedMinutes: z.number().nullable(), active: z.boolean() })
    .optional(),
  sessionKind: z.string().optional(),
  activeSessionId: z.string().nullable(),
  tutorEnabled: z.boolean().optional(),
  deferredReviewId: z.string().optional(),
  reviewsPaused: z.boolean().optional(),
  plan: z
    .looseObject({
      activities: z.array(
        z.looseObject({
          kind: z.string(),
          conceptId: z.string().nullish(),
          conceptTitle: z.string().nullish(),
          plannedMinutes: z.number().optional(),
        }),
      ),
    })
    .optional(),
  ...reviewFields,
  ...continuation,
});
const progress = z.object({
  ...counts,
  studyTimeHours: z.number(),
  subjects: subjects(
    course.loose().extend({
      masteryCounts: z.record(z.string(), z.number()).optional(),
      skillMap: z.string().optional(),
    }),
  ),
  streakDays: z.number(),
  streak: z
    .looseObject({
      current: z.number(),
      longest: z.number(),
      activeDays: z.number(),
      lastActiveDate: z.string().nullable(),
      todayComplete: z.boolean(),
    })
    .optional(),
});
const week = z.object({
  units: z.array(
    z.looseObject({
      title: z.string(),
      concepts: z.array(z.string()),
      intro: z.string().optional(),
    }),
  ),
  mastery: z.array(
    z.looseObject({ conceptId: z.string(), dimension: z.string(), state: z.string() }),
  ),
});
const map = z.object({
  groups: z.array(titled.loose().extend({ kind: z.string() })),
  nodes: z.array(
    titled.loose().extend({
      groupId: z.string(),
      status: z.string(),
      placedOut: z.boolean(),
      lessonAvailable: z.boolean(),
      missingPrereqTitles: z.array(z.string()),
    }),
  ),
  edges: z.array(z.object({ from: z.string(), to: z.string() })),
});
export const progressOutputs = {
  choose_active_course: selection,
  start_course: selection.extend({ method: z.literal('beginning') }),
  get_course_progress: z.union([catalog, detail.extend(continuation)]),
  course_readiness: detail,
  update_study_settings: settings,
  set_quiz_time: settings,
  set_course_enrollment: z.object({ id: z.string(), status: z.enum(['active', 'paused']) }),
  set_study_focus: z.object({ focusSubjectId: z.string().nullable() }),
  get_study_progress: z.union([
    catalog,
    ...[plan, reviews, progress, week, map, settings, skillMap].map((view) =>
      view.extend({ ...savedWork, nextStep, next: next.optional(), arguments: args.optional() }),
    ),
  ]),
};
