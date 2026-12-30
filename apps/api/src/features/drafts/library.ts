import { randomUUID } from 'node:crypto';
import { type EngineLearner, relinkSkillDiagnostic } from '@open-academy/engine';
import { screenChoices } from '@open-academy/engine/api';
import { parseCourses } from '@open-academy/engine/node';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { Database } from '../../db/client.js';
import { courseDrafts, courseReleases, diagnosticRuns } from '../../db/schema.js';
import { earliestReview, skillReviewFields } from '../mcp-review-handoff.js';
import { boundGeneratedFile, courseFromLesson, courseFromLessons } from './course-from-lesson.js';
import {
  courseDraftIssues,
  courseDraftNextStep,
  formatValidationIssues,
  savedCourseIssues,
} from './course-issues.js';
import { checkPosition, DraftError, seriesForBuild } from './draft-conflicts.js';
import { listDrafts } from './draft-list.js';
import { guestPublishMessage } from './guest-access.js';
import { refreshSeriesSkills, skillDiagnostics, snapshot } from './lesson-diagnostics.js';
import { privateLessonChoices, resolvePrivateLessonOption } from './private-lesson-choice.js';
import {
  duePrivateLessons,
  privateLessonDueAt,
  privateLessonFeedback,
} from './private-lesson-review.js';
import { privateLessonTurn } from './private-lesson-turn.js';
import {
  loadOpenPrivateLessons,
  loadSeriesLessons,
  seriesPassGuidance,
} from './private-series-handoff.js';
import { readDraft } from './read-draft.js';
import type { fileChanges } from './schemas.js';
import {
  invalidPackFilePathMessage,
  invalidPackFilePaths,
  pack,
  privateLesson,
} from './schemas.js';
import { updatedMarker } from './study-marker.js';

export { DraftError } from './draft-conflicts.js';

function checkPackSize(files: Record<string, string>) {
  if (Object.keys(files).length > 300 || JSON.stringify(files).length > 1_000_000)
    throw new DraftError(
      'Course exceeds the hosted draft limit of 300 files or 1,000,000 characters.',
    );
}

export type DraftAccess = {
  enabled?: boolean;
  reviews?: import('../review-summary.js').ReviewService;
  db: Database;
  userId: string;
  author: boolean;
  now: () => Date;
  timeZone?: string;
  learner?: () => EngineLearner;
  origin?: string;
};

export function draftLibrary({
  db,
  userId,
  author,
  now,
  origin,
  learner,
  enabled = true,
  timeZone = 'UTC',
}: DraftAccess) {
  const own = (id: string) => and(eq(courseDrafts.id, id), eq(courseDrafts.userId, userId));
  const writeAuthor = () => {
    if (!author) throw new DraftError(guestPublishMessage(origin));
  };
  async function skillDiagnostic(id: string) {
    return (await skillDiagnostics(db, userId, [id])).get(id);
  }
  async function get(id: string) {
    const [draft] = await db.select().from(courseDrafts).where(own(id));
    if (!draft) throw new DraftError('Draft unavailable.');
    return draft;
  }
  async function save(
    kind: 'lesson' | 'course',
    name: string,
    document: unknown,
    id?: string,
    revision?: number,
    studyStart: typeof courseDrafts.$inferSelect.studyStart = null,
    writer: Pick<Database, 'insert' | 'update'> = db,
  ) {
    const fields = { kind, title: name, document };
    const rows = id
      ? await writer
          .update(courseDrafts)
          .set({
            ...fields,
            revision: (revision ?? 0) + 1,
            // An answer can clear the marker without changing the draft revision.
            ...(kind === 'lesson'
              ? {
                  studyStart: sql`case when ${courseDrafts.studyStart} is not null then ${updatedMarker(courseDrafts.studyStart, studyStart ?? {})} end`,
                }
              : { attempts: 0, dueAt: null, studyStart }),
          })
          .where(
            and(own(id), eq(courseDrafts.kind, kind), eq(courseDrafts.revision, revision ?? 0)),
          )
          .returning({ id: courseDrafts.id, revision: courseDrafts.revision })
      : await writer
          .insert(courseDrafts)
          .values({ ...fields, userId, studyStart })
          .returning({ id: courseDrafts.id, revision: courseDrafts.revision });
    if (!rows[0]) throw new DraftError('Reopen the draft to get its current revision.');
    return rows[0];
  }
  async function saveGeneratedCourse(title: string, files: Record<string, string>) {
    checkPackSize(files);
    // Bound each file only after the aggregate limit check, so oversized series still fail as before.
    files = Object.fromEntries(
      Object.entries(files).map(([path, text]) => [path, boundGeneratedFile(text)]),
    );
    if (courseDraftIssues(files).length)
      throw new DraftError(
        'The lesson material did not pass course validation. Check the source lessons before building again.',
      );
    return save('course', title, { title, files });
  }
  async function preview(id: string) {
    const draft = await get(id);
    if (draft.kind === 'course') {
      return {
        id,
        title: draft.title,
        kind: draft.kind,
        revision: draft.revision,
        files: pack.parse(draft.document).files,
      };
    }
    if (draft.kind !== 'lesson') throw new DraftError('Draft unavailable.');
    const parsed = privateLesson.parse(draft.document);
    const fresh = parsed.diagnosticId
      ? ((await skillDiagnostic(parsed.diagnosticId))?.view ?? null)
      : null;
    const lesson = fresh ? { ...parsed, skillMap: snapshot(fresh) } : parsed;
    return {
      id,
      revision: draft.revision,
      kind: draft.kind,
      objective: lesson.objective,
      series: lesson.series,
      diagnosticId: lesson.diagnosticId,
      skillMap: lesson.skillMap,
      startingKnowledge: fresh?.startingKnowledge,
      explanation: lesson.explanation,
      workedExample: lesson.workedExample,
      dueAt: draft.dueAt,
      reviewing: draft.attempts >= lesson.questions.length,
      ...privateLessonTurn(lesson, id, draft.revision, draft.attempts + 1),
    };
  }
  async function checked(id: string, revision: number) {
    return validateDraft(await get(id), revision);
  }
  function validateDraft(draft: typeof courseDrafts.$inferSelect, revision: number) {
    if (draft.kind !== 'course' || draft.revision !== revision)
      throw new DraftError('Open the current course revision first.');
    const { files } = pack.parse(draft.document);
    validateFiles(files);
    return { title: draft.title, files };
  }
  function validateFiles(files: Record<string, string>) {
    const issues = courseDraftIssues(files);
    if (issues.length) throw new DraftError(formatValidationIssues(issues));
  }
  return {
    list: (series?: string) => listDrafts(db, userId, series),
    dueLessons: (zone: string) => duePrivateLessons(db, userId, now(), zone),
    openLessons: () => loadOpenPrivateLessons(db, userId),
    preview,
    readLesson: (id: string) => readDraft(db, userId, id),
    async deleteDrafts(ids: string[]) {
      await db
        .delete(courseDrafts)
        .where(
          and(
            eq(courseDrafts.userId, userId),
            inArray(courseDrafts.kind, ['lesson', 'course']),
            inArray(courseDrafts.id, ids),
          ),
        );
    },
    async deleteDraft(id: string) {
      const [deleted] = await db
        .delete(courseDrafts)
        .where(and(own(id), inArray(courseDrafts.kind, ['lesson', 'course'])))
        .returning({ id: courseDrafts.id, kind: courseDrafts.kind, title: courseDrafts.title });
      if (!deleted) {
        return { id, deleted: false, alreadyDeleted: true };
      }
      return { id: deleted.id, kind: deleted.kind, title: deleted.title, deleted: true };
    },
    async lesson(
      lesson: z.infer<typeof privateLesson>,
      id?: string,
      revision?: number,
      authoringOnly?: boolean,
    ) {
      if (id && (!lesson.series || !lesson.diagnosticId)) {
        const draft = await get(id);
        if (draft.kind === 'lesson' && draft.revision === revision) {
          const saved = privateLesson.parse(draft.document);
          lesson = {
            ...lesson,
            ...(lesson.series || !saved.series ? {} : { series: saved.series }),
            ...(lesson.diagnosticId || !saved.diagnosticId
              ? {}
              : { diagnosticId: saved.diagnosticId }),
          };
        }
      }
      if (lesson.diagnosticId) {
        const found = await skillDiagnostic(lesson.diagnosticId);
        if (!found) throw new DraftError('Skill diagnostic not found.');
        lesson = { ...lesson, skillMap: snapshot(found.view) };
      } else {
        const { skillMap: _skillMap, ...withoutMap } = lesson;
        lesson = withoutMap;
      }
      const series = lesson.series;
      const start = { ...series, authoringOnly };
      if (!series) return save('lesson', lesson.title, lesson, id, revision, start);
      return db.transaction(async (tx) => {
        await checkPosition(tx, userId, series, id);
        return save('lesson', lesson.title, lesson, id, revision, start, tx);
      });
    },
    async answer(
      id: string,
      revision: number,
      attempt: number,
      option: number | string | undefined,
      dontRemember = false,
    ) {
      if (dontRemember ? option !== undefined : option === undefined)
        throw new DraftError('Provide either an option or dontRemember.');
      const draft = await get(id);
      if (draft.kind !== 'lesson' || draft.revision !== revision || draft.attempts + 1 !== attempt)
        throw new DraftError('Reopen this lesson before answering.');
      const lesson = privateLesson.parse(draft.document);
      const question = lesson.questions[draft.attempts % lesson.questions.length];
      if (dontRemember && draft.attempts < lesson.questions.length)
        throw new DraftError('Use dontRemember only when reviewing a completed private lesson.');
      const selected =
        option === undefined ? undefined : resolvePrivateLessonOption(question.options, option);
      if (selected && 'error' in selected) throw new DraftError(selected.error);
      const correct = selected?.index === question.correctIndex;
      const advances = correct || dontRemember;
      const finished = advances && attempt % lesson.questions.length === 0;
      // A retry can recover a wrong option. A forgotten answer advances without recovery.
      const passHadLapse = draft.passHadLapse || dontRemember;
      const dueAt = !enabled
        ? draft.dueAt
        : draft.passHadLapse && draft.dueAt
          ? draft.dueAt
          : privateLessonDueAt({ correct, now: now(), timeZone });
      const changed = await db
        .update(courseDrafts)
        .set({
          studyStart: null,
          attempts: advances ? attempt : draft.attempts,
          passHadLapse: !finished && passHadLapse,
          dueAt,
        })
        .where(
          and(own(id), eq(courseDrafts.revision, revision), eq(courseDrafts.attempts, attempt - 1)),
        )
        .returning({ id: courseDrafts.id });
      if (!changed.length) throw new DraftError('The question has changed. Reopen this lesson.');
      const grade = {
        title: lesson.title,
        id,
        revision,
        correct,
        feedback: privateLessonFeedback(advances, question.feedback),
        dueAt,
      };
      if (!advances) {
        return { ...grade, retry: true, ...privateLessonTurn(lesson, id, revision, attempt) };
      }
      const answered = {
        ...grade,
        ...(dontRemember
          ? {
              retry: false,
              correctAnswer: privateLessonChoices(question.options)[question.correctIndex].text,
            }
          : {}),
      };
      if (!finished)
        return { ...answered, ...privateLessonTurn(lesson, id, revision, attempt + 1) };

      // The pass is saved. A failed suggestion read must not make the answer look retryable.
      const study = learner?.();
      const [lessons, reviews, due] = await Promise.all([
        duePrivateLessons(db, userId, now(), timeZone).catch(() => []),
        study?.reviews().catch(() => undefined),
        study?.dueReviewCount().catch(() => undefined),
      ]);
      const review = enabled
        ? earliestReview(reviews?.body, lessons, skillReviewFields(due, {}), timeZone)
        : undefined;
      const seriesLessons =
        !review && lesson.series
          ? await loadSeriesLessons(db, userId, lesson.series.id).catch(() => undefined)
          : undefined;
      const guidance =
        review ??
        (lesson.series && seriesLessons
          ? seriesPassGuidance({
              passHadLapse,
              currentId: id,
              series: lesson.series,
              lessons: seriesLessons,
            })
          : { next: null });
      return { ...answered, question: null, upNext: null, passComplete: true, ...guidance };
    },
    async fromSeries(seriesId: string) {
      const lessons = await seriesForBuild(db, userId, seriesId);
      const title = lessons[0]?.lesson.series?.title;
      if (!title) throw new DraftError('No private lessons found for this series.');
      await refreshSeriesSkills(db, userId, lessons);
      const files = courseFromLessons(lessons, title, randomUUID());
      const saved = await saveGeneratedCourse(title, files);
      return { ...saved, seriesId, lessonCount: lessons.length };
    },
    async fromLesson(id: string, revision?: number) {
      const draft = await get(id);
      if (draft.kind !== 'lesson' || (revision !== undefined && draft.revision !== revision))
        throw new DraftError('Open the current private lesson first.');
      const parsed = privateLesson.parse(draft.document);
      const fresh = parsed.diagnosticId ? await skillDiagnostic(parsed.diagnosticId) : null;
      const lesson = fresh ? { ...parsed, skillMap: snapshot(fresh.view) } : parsed;
      const saved = await saveGeneratedCourse(lesson.title, courseFromLesson(lesson, id));
      const topicId = `topic-${id}`;
      const courseId = `course-${id}`;
      if (fresh) {
        const linked = relinkSkillDiagnostic(fresh.run.state, topicId, courseId);
        if (linked) {
          await db
            .update(diagnosticRuns)
            .set({ state: linked.state, summary: linked.summary })
            .where(and(eq(diagnosticRuns.id, fresh.run.id), eq(diagnosticRuns.userId, userId)));
        }
      }
      return fresh ? { ...saved, startingKnowledge: fresh.view.startingKnowledge } : saved;
    },
    async course(
      name: string,
      changes: z.infer<typeof fileChanges>,
      id?: string,
      revision?: number,
      authoringOnly?: boolean,
    ) {
      const invalidPaths = invalidPackFilePaths(Object.keys(changes));
      if (invalidPaths.length > 0) throw new DraftError(invalidPackFilePathMessage(invalidPaths));
      const existing = id ? await get(id) : null;
      if (existing && existing.kind !== 'course') throw new DraftError('Expected a course draft.');
      const files = existing ? pack.parse(existing.document).files : {};
      for (const [path, value] of Object.entries(changes)) {
        if (value === null) delete files[path];
        else files[path] = value;
      }
      checkPackSize(files);
      const issues = await savedCourseIssues(files);
      // Publication can change the preference without advancing the revision.
      // Validate first, then lock only for the preference read and revision-checked write.
      return db.transaction(async (tx) => {
        if (id && authoringOnly === undefined) {
          const [current] = await tx
            .select({ marker: courseDrafts.studyStart })
            .from(courseDrafts)
            .where(own(id))
            .for('update');
          authoringOnly = current?.marker?.authoringOnly;
        }
        const marker = authoringOnly ? { authoringOnly } : issues.length ? null : {};
        const saved = await save('course', name, { title: name, files }, id, revision, marker, tx);
        return { ...saved, authoringOnly, issues, nextStep: courseDraftNextStep(issues, author) };
      });
    },
    async previewCourse(id: string, topicId?: string) {
      const draft = await get(id);
      if (draft.kind === 'lesson')
        throw new DraftError(
          'This id is a private lesson. Open it with open_draft. Call preview_course with a course draft id.',
        );
      if (draft.kind !== 'course') throw new DraftError('Draft unavailable.');
      const { files } = pack.parse(draft.document);
      const issues = courseDraftIssues(files);
      if (issues.length) throw new DraftError(formatValidationIssues(issues));
      const index = parseCourses(files);
      if (!topicId)
        return {
          id,
          revision: draft.revision,
          courses: index.courses.map((course) => ({
            title: course.title,
            entrySkills: course.entrySkills ?? [],
            units: course.units.map((unit) => ({
              title: unit.title,
              topics: unit.concepts.map((id) => {
                const topic = index.conceptsById.get(id);
                return { id, title: topic?.title, prerequisites: topic?.prereqs ?? [] };
              }),
            })),
          })),
        };
      const lesson = index.lessonsByConcept.get(topicId);
      if (!lesson) throw new DraftError('Unknown draft lesson.');
      return {
        id,
        revision: draft.revision,
        title: index.conceptsById.get(topicId)?.title,
        summary: lesson.summary,
        points: lesson.knowledge_points?.map((point) => ({
          title: point.title,
          explanation: point.explain,
          worked: point.worked,
        })),
        questions: index.exercises
          .filter((q) => q.concept === topicId)
          .map((q) => ({
            id: q.id,
            prompt: q.prompt,
            ...(q.type === 'mc'
              ? {
                  options: screenChoices(
                    q.options.map(({ id, text }) => ({ id, text })),
                    q.id,
                  ),
                }
              : {}),
          })),
      };
    },
    checked,
    async publish(id: string, revision: number, authoringOnly?: boolean) {
      writeAuthor();
      return db.transaction(async (tx) => {
        // Serialize edits, deletion and both publishing paths until the snapshot commits.
        const [draft] = await tx.select().from(courseDrafts).where(own(id)).for('update');
        if (!draft) throw new DraftError('Draft unavailable.');
        const snapshot = validateDraft(draft, revision);
        const skip = authoringOnly ?? draft.studyStart?.authoringOnly;
        await tx
          .update(courseDrafts)
          .set({ studyStart: skip ? { authoringOnly: true } : {} })
          .where(own(id));
        await tx
          .insert(courseReleases)
          .values({ ...snapshot, draftId: draft.id, version: revision })
          .onConflictDoNothing();
        return {
          id: draft.id,
          ...(skip && { authoringOnly: true }),
          path: `/api/course-releases/${draft.id}/${revision}`,
          version: revision,
          courses: parseCourses(snapshot.files).courses.map(({ id, title }) => ({ id, title })),
        };
      });
    },
    async submit(id: string, version: number) {
      writeAuthor();
      return db.transaction(async (tx) => {
        const [draft] = await tx
          .select({ kind: courseDrafts.kind })
          .from(courseDrafts)
          .where(own(id))
          .for('update');
        if (draft?.kind !== 'course') throw new DraftError('Draft unavailable.');
        const target = and(eq(courseReleases.draftId, id), eq(courseReleases.version, version));
        const [release] = await tx.select().from(courseReleases).where(target);
        if (!release)
          throw new DraftError('Publish this version before requesting a catalog listing.');
        if (!release.catalogRequested) {
          validateFiles(release.files);
          await tx.update(courseReleases).set({ catalogRequested: true }).where(target);
        }
        return { requested: true, version };
      });
    },
  };
}
