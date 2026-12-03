import type { CourseCatalogPayload, CoursePayload } from '../api/course.js';
import type { ContentIndex } from '../course/types.js';
import { answerForProfile, recordOutcome } from './decisions.js';
import type { SimulatorDriver } from './driver.js';
import { coursePageTopics } from './invariants/course-page.js';
import { recordOverplacement } from './placement.js';
import type { ProfileRuntime } from './runtime-types.js';
import { numeric, object, text } from './value.js';

export function courseRows(catalog: CourseCatalogPayload) {
  return catalog.subjects.flatMap((subject) => subject.courses);
}

export async function fetchCourseCatalog(
  api: SimulatorDriver,
  now: Date,
): Promise<CourseCatalogPayload> {
  return api.require<CourseCatalogPayload>({ kind: 'courseCatalog' }, now);
}

export async function fetchCoursePage(
  api: SimulatorDriver,
  now: Date,
  courseId: string,
): Promise<CoursePayload> {
  return api.require<CoursePayload>({ kind: 'course', courseId: courseId }, now);
}

export async function startCourse(
  api: SimulatorDriver,
  content: ContentIndex,
  runtime: ProfileRuntime,
  courseId: string,
  now: Date,
  day: number,
): Promise<void> {
  await api.require({ kind: 'setActiveCourse', body: { courseId } }, now);
  const overplaced = runtime.profile === 'overplaced';
  if (runtime.profile !== 'placement' && !overplaced) {
    await api.require(
      { kind: 'startCourse', courseId: courseId, body: { method: 'beginning' } },
      now,
    );
    return;
  }
  const placement = object(await api.require({ kind: 'startPlacement', body: { courseId } }, now));
  const placementId = text(placement.id);
  if (!placementId) throw new Error('Placement start did not return a run id');
  const course = content.coursesById.get(courseId);
  const topics = [...new Set(course?.units.flatMap((unit) => unit.concepts) ?? [])].filter(
    (conceptId) => content.conceptsById.get(conceptId)?.status !== 'stub',
  );
  // Overplacement can include an early foundation the learner only guessed.
  // A contiguous known prefix makes every inferred foundation genuinely known.
  const knownTopics = new Set(
    topics.slice(0, Math.ceil(topics.length / 3)).filter((_, i) => !overplaced || i % 3 !== 0),
  );
  const guessedTopics = new Set(
    overplaced
      ? topics.slice(0, Math.ceil((topics.length * 2) / 3)).filter((id) => !knownTopics.has(id))
      : [],
  );
  for (const conceptId of knownTopics) runtime.placement.trulyKnown.add(conceptId);
  for (let step = 0; step < 64; step += 1) {
    const next = object(
      await api.require({ kind: 'placementNext', placementId: placementId }, now),
    );
    const exercise = object(next.exercise);
    const exerciseId = text(exercise.id);
    if (!exerciseId) break;
    const conceptId = text(exercise.concept) ?? text(next.conceptId) ?? '';
    const guessed = guessedTopics.has(conceptId);
    const know = knownTopics.has(conceptId) || guessed;
    const targetSeconds = content.exercisesById.get(exerciseId)?.target_seconds ?? 90;
    const body = know
      ? {
          exerciseId,
          answer: answerForProfile(content, exerciseId, 0, true),
          ...(overplaced ? { durationMs: guessed ? targetSeconds * 3_000 : 5_000 } : {}),
        }
      : { exerciseId, dontKnow: true };
    const result = object(
      await api.require({ kind: 'placementAnswer', placementId: placementId, body: body }, now),
    );
    recordOutcome(runtime, conceptId, day, know ? numeric(result.correct, 1) : 0);
    if (result.complete === true || result.completed === true) break;
  }
  await api.require({ kind: 'placementResults', placementId: placementId }, now);
  if (overplaced && api.userId) {
    await recordOverplacement(api.audit, api.userId, runtime.placement);
  }
}

export function newTopicsCompleted(before: CoursePayload, after: CoursePayload): number {
  const completedBefore = new Set(
    coursePageTopics(before)
      .filter((topic) => topic.status === 'complete')
      .map((topic) => topic.conceptId),
  );
  return coursePageTopics(after).filter(
    (topic) => topic.status === 'complete' && !completedBefore.has(topic.conceptId),
  ).length;
}

export function isCourseComplete(
  course: CourseCatalogPayload['subjects'][number]['courses'][number],
) {
  return (
    course.status === 'completed' ||
    (course.topicsTotal > 0 && course.topicsDone >= course.topicsTotal)
  );
}

export function syncCourseSummaries(
  runtime: ProfileRuntime,
  catalog: CourseCatalogPayload,
  day: number,
) {
  const rows = new Map(courseRows(catalog).map((course) => [course.id, course]));
  for (const summary of runtime.report.courses) {
    const row = rows.get(summary.courseId);
    if (!row) continue;
    summary.title = row.title;
    if (isCourseComplete(row) && summary.finishedDay === null) {
      summary.finishedDay = summary.startedDay === null ? 0 : day;
      summary.daysToFinish =
        summary.startedDay === null ? 0 : summary.finishedDay - summary.startedDay + 1;
    }
  }
}

export function incompleteCourse(
  catalog: CourseCatalogPayload,
  selectedCourseIds: readonly string[],
) {
  const selected = new Set(selectedCourseIds);
  return courseRows(catalog).find((course) => selected.has(course.id) && !isCourseComplete(course));
}

export function nextCourseInHomeOrder(
  catalog: CourseCatalogPayload,
  selectedCourseIds: readonly string[],
  currentCourseId: string | undefined,
  noProgressDays: Map<string, number>,
) {
  const ordered = courseRows(catalog).filter((course) => selectedCourseIds.includes(course.id));
  const incomplete = ordered.filter((course) => !isCourseComplete(course));
  if (incomplete.length === 0) return undefined;
  const current = incomplete.find((course) => course.id === currentCourseId);
  if (current && (noProgressDays.get(current.id) ?? 0) < 7) return current;

  const currentIndex = ordered.findIndex((course) => course.id === currentCourseId);
  for (let offset = 1; offset <= ordered.length; offset += 1) {
    const index = (currentIndex + offset + ordered.length) % ordered.length;
    const candidate = ordered[index];
    if (!candidate || isCourseComplete(candidate)) continue;
    if ((noProgressDays.get(candidate.id) ?? 0) >= 7) noProgressDays.set(candidate.id, 0);
    return candidate;
  }
  return undefined;
}
