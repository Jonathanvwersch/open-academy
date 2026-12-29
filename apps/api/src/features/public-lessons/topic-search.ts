import type { ContentIndex } from '@open-academy/engine';
import { z } from 'zod';
import { type DeckMetadata, deckNames, level, topicKey } from '../../content/decks.js';
import { guestDeckHint } from './guest-deck-guidance.js';
import {
  matchesTopic,
  publicCourseRows,
  publicLessonRows,
  searchLessons,
  topicSequences,
} from './lesson-search.js';
import { lessonAction, listLessonsHandoff } from './next-lesson-handoff.js';
import { firstAction } from './starter-guidance.js';

export const topicInput = z.strictObject({
  query: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .optional()
    .describe('Search public courses, lessons and decks by topic or language. Omit to browse.'),
  offset: z
    .int()
    .nonnegative()
    .optional()
    .describe('Use nextOffset for the next page of up to 40 lessons.'),
});
export const pageSize = 40;
const action = { next: z.string(), arguments: z.record(z.string(), z.unknown()) };
const lesson = z.object({
  courseId: z.string(),
  unit: z.string(),
  lessonId: z.string(),
  title: z.string(),
});
export const topicOutput = z.object({
  courses: z.array(z.object({ courseId: z.string(), title: z.string(), ...action })),
  lessons: z.array(lesson.extend(action)),
  decks: z.array(
    z.object({ deckId: z.string(), title: z.string(), levels: z.array(level), ...action }),
  ),
  nextOffset: z.int().nullable(),
  learning: z.string().optional(),
  hint: z.string().optional(),
  nextLesson: lesson.omit({ unit: true }).extend({ conceptId: z.string() }).optional(),
  next: action.next.optional(),
  arguments: action.arguments.optional(),
});
const browseLessonsOutput = topicOutput
  .omit({ courses: true, decks: true })
  .extend({ lessons: z.array(lesson) });
const id = z.string().min(1).max(160);
export const courseOutput = z.object({
  courses: z.array(
    z.object({
      courseId: id,
      title: z.string(),
      description: z.string().optional(),
      entrySkills: z
        .array(z.object({ skill: z.string(), topicId: id.optional(), courseId: id.optional() }))
        .optional(),
      outcomes: z.array(z.string()).optional(),
      lessonCount: z.int().nonnegative(),
      firstLessonId: id.nullable(),
      order: z.int().positive(),
    }),
  ),
});
export const lessonsOutput = topicOutput.partial().extend({
  ...browseLessonsOutput.shape,
  lessons: z.union([topicOutput.shape.lessons, browseLessonsOutput.shape.lessons]),
});

export type TopicSearch = (query: string, offset?: number) => Promise<z.infer<typeof topicOutput>>;

export function searchTopics(
  index: ContentIndex,
  catalog: DeckMetadata[],
  query: string,
  offset: number,
  study: boolean,
  signedIn: boolean,
  courseId?: string,
) {
  const allRows = publicLessonRows(index);
  const rows = courseId ? allRows.filter((row) => row.courseId === courseId) : allRows;
  const needle = ` ${topicKey(query)} `;
  const aliases = new Set<string>();
  const decks = catalog.flatMap((deck) => {
    const names = deckNames(deck);
    if (![...names].some((name) => needle.includes(` ${name} `))) return [];
    for (const name of names) aliases.add(name);
    const deckId = deck.id;
    return [
      {
        deckId,
        title: deck.title,
        levels: deck.levels,
        next: 'start_deck',
        arguments: { deckId },
      },
    ];
  });
  const sequences = topicSequences(query, [...aliases]);
  const courses = publicCourseRows(index, allRows)
    .filter(
      (course) =>
        (!courseId || courseId === course.courseId) &&
        matchesTopic(
          [
            course.courseId,
            course.title,
            course.description ?? '',
            ...(course.outcomes ?? []),
            ...(course.entrySkills ?? []).map((item) => item.skill),
          ],
          sequences,
        ),
    )
    .map(({ courseId, title }) => ({
      courseId,
      title,
      next: study ? 'start_course' : 'list_lessons',
      arguments: { courseId },
    }));
  const first = courses[0] ?? decks[0];
  const found = searchLessons(rows, query, courseId ? { allRows, courseId } : undefined, !study, {
    sequences,
    otherMatches: Boolean(first),
  });
  const end = offset + pageSize;
  const lessons = found.matches.slice(offset, end).map(({ courseId, unit, lessonId, title }) => {
    const item = { courseId, unit, lessonId, title };
    return { ...item, ...lessonAction(item, study) };
  });
  const handoff =
    listLessonsHandoff(found.matches[offset], study) ??
    (first && { next: first.next, arguments: first.arguments });
  const guidance = !study
    ? guestDeckHint
    : signedIn
      ? ''
      : 'Sign in to keep deck progress across devices.';
  const hint = decks.length
    ? [
        'Use start_deck with the chosen deckId and optionally a listed level as startLevel.',
        guidance,
      ]
        .filter(Boolean)
        .join(' ')
    : found.hint;
  return {
    learning: firstAction(query),
    courses,
    lessons,
    decks,
    nextOffset: end < found.matches.length ? end : null,
    ...handoff,
    ...(hint && { hint }),
    matched: Boolean(first || found.matches.length),
  };
}
