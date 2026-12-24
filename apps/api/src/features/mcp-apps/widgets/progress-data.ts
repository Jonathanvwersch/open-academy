export const copy = {
  loading: 'Loading study progress…',
  unavailable: 'Ask for your study progress again in chat.',
  progress: 'Study progress',
  topics: 'Topics completed',
  streak: 'Streak in days',
  retained: 'retained',
  independent: 'independent',
  plan: 'Today’s plan',
  lesson: 'Next lesson',
  reviews: 'Reviews',
  due: 'Reviews due',
  clear: 'All caught up',
  empty: 'Choose a course',
  explore: 'Explore courses',
  browse: 'Show me the courses I can study in Open Academy.',
  resume: 'Continue studying',
  continueMessage:
    'Continue my studies using the recommended next step and any returned arguments from this study result.',
  start: 'Start reviews',
  reviewMessage: 'Start my first due review using the review guidance from this study result.',
  courses: 'Courses',
  map: 'Study map',
  mapped: 'Topics on the map',
  skills: 'Skills',
  week: 'This week',
  settings: 'Study settings',
  minutes: 'Minutes per week',
  units: 'Units',
  chat: 'Continue in chat',
  discuss: 'Walk me through this study result in chat.',
} as const;

type Fields = Record<string, unknown>;
type Course = { title: string; done: number; total: number; mastery: string[] };
type Metric = [string, string | number];
export type Summary = {
  heading: string;
  metrics?: Metric[];
  courses?: Course[];
  lesson?: string;
  action?: { label: string; message: string };
};

const explore = { label: copy.explore, message: copy.browse };
const resume = { label: copy.resume, message: copy.continueMessage };
const review = { label: copy.start, message: copy.reviewMessage };
const chat = { label: copy.chat, message: copy.discuss };

function record(value: unknown): value is Fields {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function course(value: unknown): Course {
  if (!record(value)) throw new Error();
  const { title, topicsDone: done, topicsTotal: total, masteryCounts } = value;
  if (typeof title !== 'string' || !title.trim() || !count(done) || !count(total) || done > total)
    throw new Error();
  const mastery: string[] = [];
  if (record(masteryCounts)) {
    for (const key of ['independent', 'retained'] as const) {
      const n = masteryCounts[key];
      if (count(n) && n > 0) mastery.push(`${n} ${copy[key]}`);
    }
  }
  return { title, done, total, mastery };
}

// The tool returns the body directly without echoing the requested view.
export function summary(data: unknown): Summary {
  if (!record(data)) throw new Error();
  const { subjects, topicsDone, topicsTotal, studyCourses, dueReviews, dueNow, nextLesson } = data;
  const lesson =
    record(nextLesson) && typeof nextLesson.title === 'string' ? nextLesson.title : undefined;
  const empty = data.next
    ? { heading: copy.resume, action: resume }
    : { heading: copy.empty, action: explore };
  if (count(dueNow)) {
    return {
      heading: dueNow ? copy.reviews : copy.clear,
      metrics: [[copy.due, dueNow]],
      action: dueNow ? review : undefined,
    };
  }
  if (Array.isArray(studyCourses) && count(dueReviews)) {
    if (!studyCourses.length && !dueReviews && !lesson && !data.activeSessionId) return empty;
    return {
      heading: copy.plan,
      metrics: [[copy.due, dueReviews]],
      courses: studyCourses.map(course),
      lesson,
      action: data.activeSessionId
        ? resume
        : dueReviews
          ? review
          : lesson
            ? { ...resume, label: copy.lesson }
            : resume,
    };
  }
  if (Array.isArray(subjects)) {
    const rows = subjects.flatMap((subject) => {
      if (!record(subject) || !Array.isArray(subject.courses)) throw new Error();
      return subject.courses;
    });
    if (!('topicsTotal' in data) && !('topicsDone' in data)) {
      const courses = rows.filter((row) => record(row) && row.status !== 'not_started').map(course);
      const savedWork = data.next === 'open_draft' || data.next === 'read_skill_map';
      return {
        heading: copy.courses,
        courses,
        lesson,
        action: courses.length || savedWork ? resume : explore,
      };
    }
    if (!count(topicsDone) || !count(topicsTotal) || topicsDone > topicsTotal) throw new Error();
    if (!rows.length && !topicsTotal) return empty;
    if (!rows.length) throw new Error();
    const streak = data.streakDays ?? (record(data.streak) ? data.streak.current : undefined);
    const metrics: Metric[] = [[copy.topics, `${topicsDone} / ${topicsTotal}`]];
    if (count(streak)) metrics.push([copy.streak, streak]);
    return {
      heading: copy.progress,
      metrics,
      courses: rows.map(course),
      action: topicsDone === topicsTotal ? explore : resume,
    };
  }
  if (Array.isArray(data.nodes))
    return { heading: copy.map, metrics: [[copy.mapped, data.nodes.length]], action: chat };
  if (Array.isArray(data.skills))
    return { heading: copy.skills, metrics: [[copy.skills, data.skills.length]], action: chat };
  if (Array.isArray(data.units))
    return { heading: copy.week, metrics: [[copy.units, data.units.length]], action: chat };
  if (record(data.dailyMinutes)) {
    const minutes = Object.values(data.dailyMinutes);
    if (minutes.length === 7 && minutes.every(count))
      return {
        heading: copy.settings,
        metrics: [[copy.minutes, minutes.reduce((a, b) => a + b, 0)]],
        action: chat,
      };
  }
  throw new Error();
}
