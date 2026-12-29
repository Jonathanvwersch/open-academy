import type { ContentIndex } from '@open-academy/engine';
import { topicKey } from '../../content/decks.js';

export type PublicLesson = {
  courseId: string;
  courseTitle: string;
  unit: string;
  lessonId: string;
  title: string;
  description: string;
};

const aiQueries = [
  'ai',
  'artificial intelligence',
  'ai engineering',
  'artificial intelligence engineering',
];
const aiTopics = [
  ['ml', 'machine learning'],
  ['dl', 'deep learning'],
  ['llm', 'large language model'],
];

const synonymGroups = [
  ...aiTopics,
  ['bayes', 'bayesian'],
  ['flashattention', 'flash attention'],
  ['vllm'],
  ['cnn', 'convolutional network'],
  ['rag', 'retrieval augmented generation'],
  ['moe', 'mixture of experts'],
  ['attention', 'attention mechanism', 'self attention', 'selfattention'],
  ['optimizer', 'optimiser', 'optimization', 'optimisation', 'gradient descent', 'adam'],
];

export function publicLessonRows(index: ContentIndex): PublicLesson[] {
  return index.courses.flatMap((course) =>
    course.units.flatMap((unit) =>
      unit.concepts.flatMap((lessonId) => {
        const topic = index.conceptsById.get(lessonId);
        return topic?.status === 'authored' && index.lessonsByConcept.has(lessonId)
          ? [
              {
                courseId: course.id,
                courseTitle: course.title,
                unit: unit.title,
                lessonId,
                title: topic.title,
                description: topic.description,
              },
            ]
          : [];
      }),
    ),
  );
}

export function resolveCourseId(
  courses: readonly { id: string }[],
  courseId: string,
): string | undefined {
  const normalized = courseId.trim().toLowerCase();
  if (!normalized) return undefined;
  return (
    courses.find((course) => course.id === courseId)?.id ??
    courses.find((course) => course.id.toLowerCase() === normalized)?.id
  );
}

export function searchLessons(
  rows: readonly PublicLesson[],
  query?: string,
  scope?: { allRows: readonly PublicLesson[]; courseId: string },
  guest = false,
  topic?: { sequences: string[][]; otherMatches: boolean },
) {
  const trimmed = query?.trim();
  if (!trimmed) return { matches: [...rows] };
  const sequences = topic?.sequences ?? querySequences(trimmed);
  const matches = sequences.length ? rows.filter((row) => rowMatches(row, sequences)) : [];
  if (
    normalizeText(trimmed) === 'python' &&
    matches.length === 1 &&
    matches[0]?.lessonId === 'pytorch-basics'
  ) {
    return {
      matches,
      hint: 'This lesson assumes Python experience and covers training loops. Check whether the learner knows basic Python before starting.',
    };
  }
  if (matches.length || topic?.otherMatches) return { matches };
  const otherCourses =
    scope && sequences.length
      ? matchingCourseIds(
          scope.allRows.filter((row) => row.courseId !== scope.courseId),
          sequences,
        )
      : [];
  return {
    matches: [],
    hint: searchHint(trimmed, closeLessons(rows, trimmed), scope?.courseId, otherCourses, guest),
  };
}

export function nextLessonId(rows: readonly PublicLesson[], courseId: string, lessonId: string) {
  const lessons = rows.filter((row) => row.courseId === courseId);
  const index = lessons.findIndex((row) => row.lessonId === lessonId);
  return lessons[index + 1]?.lessonId;
}

function matchingCourseIds(rows: readonly PublicLesson[], sequences: readonly string[][]) {
  const seen = new Set<string>();
  const courseIds: string[] = [];
  for (const row of rows) {
    if (seen.has(row.courseId)) continue;
    if (rowMatches(row, sequences)) {
      seen.add(row.courseId);
      courseIds.push(row.courseId);
    }
  }
  return courseIds;
}

function searchHint(
  query: string,
  close: readonly PublicLesson[],
  courseId?: string,
  otherCourses: readonly string[] = [],
  guest = false,
) {
  const topic = `“${query}”`;
  const intro =
    'For learning, call get_started with this exact topic now. Only for explicit browsing, explain there’s no ready-made course and offer';
  const offer = guest
    ? `${intro} a 10-minute Socratic session, a custom course, or flashcards in chat. Use sign_up only when saving requires it.`
    : `${intro} a quick Socratic chat, a custom course, or flashcards via save_review_items.`;
  const inCourse = courseId ? ` in ${courseId}` : '';
  const elsewhere = otherCourses.length
    ? ` Matching lessons appear in ${joinList(otherCourses)}.`
    : '';
  if (elsewhere)
    return `No lessons matched ${topic}${inCourse}.${elsewhere} Use list_lessons with the matching course ID.`;
  if (!close.length) return `No lessons matched ${topic}${inCourse}. ${offer}`;
  const names = close
    .map((lesson) => `${lesson.title} (${lesson.lessonId}, ${lesson.unit})`)
    .join(', ');
  return `No lessons matched ${topic}${inCourse}. Close matches include ${names}. ${offer}`;
}

function joinList(items: readonly string[]) {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

function rowMatches(row: PublicLesson, sequences: readonly string[][]) {
  const fields = [
    row.title,
    row.lessonId,
    row.description,
    row.unit,
    row.courseTitle,
    row.courseId,
  ];
  return matchesTopic(fields, sequences);
}

function containsSequence(haystack: readonly string[], sequence: readonly string[]) {
  if (!sequence.length || haystack.length < sequence.length) return false;
  for (let start = 0; start <= haystack.length - sequence.length; start += 1) {
    if (sequence.every((token, index) => tokenMatches(token, haystack[start + index] ?? ''))) {
      return true;
    }
  }
  return false;
}

function tokenMatches(query: string, doc: string) {
  const left = canon(query);
  const right = canon(doc);
  return left === right || (left.length >= 4 && right.startsWith(left));
}

function closeLessons(rows: readonly PublicLesson[], query: string) {
  const needles = tokenize(query).map(canon);
  if (!needles.length) return [];
  const seen = new Set<string>();
  return rows
    .map((row) => ({ row, score: closeScore(row, needles) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      const byScore = b.score - a.score;
      if (byScore) return byScore;
      const byTitle = a.row.title.localeCompare(b.row.title);
      return byTitle || a.row.lessonId.localeCompare(b.row.lessonId);
    })
    .flatMap(({ row }) => {
      if (seen.has(row.lessonId)) return [];
      seen.add(row.lessonId);
      return seen.size <= 3 ? [row] : [];
    });
}

function closeScore(row: PublicLesson, needles: readonly string[]) {
  const fields = [
    tokenize(row.title).map(canon),
    tokenize(row.lessonId).map(canon),
    tokenize(`${row.description} ${row.unit} ${row.courseTitle} ${row.courseId}`).map(canon),
  ];
  let score = 0;
  for (const needle of needles) {
    let best = 0;
    const forms = relatedTokens(needle);
    fields.forEach((tokens, index) => {
      if (tokens.some((token) => near(needle, token) || forms.includes(token))) {
        best = Math.max(best, 3 - index);
      }
    });
    if (!best) return 0;
    score += best;
  }
  return score;
}

function relatedTokens(needle: string) {
  const forms = new Set<string>();
  for (const group of synonymGroups) {
    const tokens = group.flatMap((item) => tokenize(normalizeText(item)).map(canon));
    if (!tokens.some((token) => near(needle, token))) continue;
    for (const item of group) {
      const parts = tokenize(normalizeText(item)).map(canon);
      if (parts.length === 1 && parts[0]) forms.add(parts[0]);
      for (const part of parts) if (near(needle, part)) forms.add(part);
    }
  }
  return [...forms];
}

function near(left: string, right: string) {
  if (left === right) return true;
  const shorter = left.length < right.length ? left : right;
  const longer = left.length < right.length ? right : left;
  if (shorter.length >= 4 && longer.startsWith(shorter) && longer.length - shorter.length <= 2) {
    return true;
  }
  return (
    left.length >= 5 &&
    right.length >= 5 &&
    sharedPrefix(left, right) >= 2 &&
    editDistance(left, right) === 1
  );
}

const maxSequences = 32;

export function topicSequences(query: string, aliases: readonly string[]) {
  return [...querySequences(query), ...aliases.map(tokenize)];
}

export function matchesTopic(fields: string[], sequences: readonly string[][]) {
  return fields.some((field) => {
    const tokens = tokenize(field);
    return sequences.some((sequence) => containsSequence(tokens, sequence));
  });
}

function querySequences(query: string) {
  const normalized = normalizeText(query);
  const sequences = new Map<string, string[]>();
  const add = (tokens: string[]) => {
    if (!tokens.length || sequences.size >= maxSequences) return;
    sequences.set(tokens.join('\0'), tokens);
  };
  add(tokenize(normalized));
  // Expand broad AI searches without widening requests for individual topics.
  if (aiQueries.includes(normalized)) {
    for (const phrase of [...aiQueries, ...aiTopics.flat()]) add(tokenize(phrase));
  }
  for (const phrase of synonymPhrases(normalized)) add(tokenize(phrase));
  const choices = tokenize(normalized).map((token) => {
    const phrases = [token, ...synonymPhrases(token)];
    return [...new Set(phrases)].map((phrase) => tokenize(phrase));
  });
  for (const sequence of cartesian(choices)) add(sequence);
  return [...sequences.values()];
}

function cartesian(choices: string[][][]) {
  let combos: string[][] = [[]];
  for (const choice of choices) {
    const next: string[][] = [];
    for (const combo of combos) {
      for (const option of choice) {
        next.push([...combo, ...option]);
        if (next.length >= maxSequences) break;
      }
      if (next.length >= maxSequences) break;
    }
    combos = next;
  }
  return combos;
}

function synonymPhrases(phrase: string) {
  const key = normalizeText(phrase);
  const keys = new Set([key, canonPhrase(key)]);
  const group = synonymGroups.find((items) =>
    items.some((item) => {
      const text = normalizeText(item);
      return keys.has(text) || keys.has(canonPhrase(text));
    }),
  );
  if (!group) return [];
  return group
    .map((item) => normalizeText(item))
    .filter((item) => item && !keys.has(item) && !keys.has(canonPhrase(item)));
}

function canonPhrase(phrase: string) {
  return tokenize(phrase).map(canon).join(' ');
}

function tokenize(value: string) {
  return normalizeText(value).split(' ').filter(Boolean);
}

function normalizeText(value: string) {
  return topicKey(value.replace(/['’]/g, ''));
}

function canon(word: string) {
  const folded = foldSpelling(word);
  return folded.length >= 4 && folded.endsWith('s') && !folded.endsWith('ss')
    ? folded.slice(0, -1)
    : folded;
}

function foldSpelling(word: string) {
  const noun = word.replace(/isation(s)?$/, 'ization$1');
  if (noun.length < 10) return noun;
  return noun
    .replace(/ising$/, 'izing')
    .replace(/ised$/, 'ized')
    .replace(/iser$/, 'izer')
    .replace(/ise$/, 'ize');
}

function sharedPrefix(left: string, right: string) {
  const limit = Math.min(left.length, right.length);
  let index = 0;
  while (index < limit && left[index] === right[index]) index += 1;
  return index;
}

function editDistance(left: string, right: string) {
  if (Math.abs(left.length - right.length) > 1) return 2;
  const width = right.length + 1;
  const dist = Array.from({ length: (left.length + 1) * width }, () => 0);
  const at = (row: number, column: number) => dist[row * width + column] ?? 0;
  const set = (row: number, column: number, value: number) => {
    dist[row * width + column] = value;
  };
  for (let row = 0; row <= left.length; row += 1) set(row, 0, row);
  for (let column = 0; column <= right.length; column += 1) set(0, column, column);
  for (let row = 1; row <= left.length; row += 1) {
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      let best = Math.min(
        at(row - 1, column) + 1,
        at(row, column - 1) + 1,
        at(row - 1, column - 1) + cost,
      );
      if (
        row > 1 &&
        column > 1 &&
        left[row - 1] === right[column - 2] &&
        left[row - 2] === right[column - 1]
      ) {
        best = Math.min(best, at(row - 2, column - 2) + 1);
      }
      set(row, column, best);
    }
  }
  const distance = at(left.length, right.length);
  return distance > 1 ? 2 : distance;
}

export function publicCourseRows(index: ContentIndex, lessons = publicLessonRows(index)) {
  return index.courses.map((course, position) => {
    const courseLessons = lessons.filter((lesson) => lesson.courseId === course.id);
    return {
      courseId: course.id,
      title: course.title,
      description: course.description,
      entrySkills: course.entrySkills,
      outcomes: course.outcomes,
      lessonCount: courseLessons.length,
      firstLessonId: courseLessons[0]?.lessonId ?? null,
      order: position + 1,
    };
  });
}
