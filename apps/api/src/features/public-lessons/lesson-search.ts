import type { ContentIndex } from '@open-academy/engine';

export type PublicLesson = {
  courseId: string;
  courseTitle: string;
  unit: string;
  lessonId: string;
  title: string;
  description: string;
};

const synonymGroups = [
  ['bayes', 'bayesian'],
  ['flashattention', 'flash attention'],
  ['vllm'],
  ['cnn', 'convolutional network'],
  ['rag', 'retrieval augmented generation'],
  ['moe', 'mixture of experts'],
  ['selfattention', 'self attention'],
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
) {
  const trimmed = query?.trim();
  if (!trimmed) return { matches: [...rows] };
  const sequences = querySequences(trimmed);
  const matches = sequences.length
    ? rows.filter((row) => sequences.some((sequence) => rowMatches(row, sequence)))
    : [];
  if (matches.length) return { matches: [...matches] };
  const otherCourses =
    scope && sequences.length
      ? matchingCourseIds(
          scope.allRows.filter((row) => row.courseId !== scope.courseId),
          sequences,
        )
      : [];
  return {
    matches: [],
    hint: searchHint(trimmed, closeLessons(rows, trimmed), scope?.courseId, otherCourses),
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
    if (sequences.some((sequence) => rowMatches(row, sequence))) {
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
) {
  const topic = `“${query}”`;
  const offer =
    'You can start a 10-minute Socratic session or build a custom course on this topic.';
  const inCourse = courseId ? ` in ${courseId}` : '';
  const elsewhere = otherCourses.length
    ? ` Matching lessons appear in ${joinList(otherCourses)}.`
    : '';
  if (!close.length) return `No lessons matched ${topic}${inCourse}.${elsewhere} ${offer}`;
  const names = close
    .map((lesson) => `${lesson.title} (${lesson.lessonId}, ${lesson.unit})`)
    .join(', ');
  if (elsewhere) {
    return `No lessons matched ${topic}${inCourse}.${elsewhere} Close matches in ${courseId} are ${names}. ${offer}`;
  }
  return `No lessons matched ${topic}${inCourse}. Close matches: ${names}. ${offer}`;
}

function joinList(items: readonly string[]) {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

function rowMatches(row: PublicLesson, sequence: readonly string[]) {
  const fields = [
    row.title,
    row.lessonId,
    row.description,
    row.unit,
    row.courseTitle,
    row.courseId,
  ];
  return fields.some((field) => containsSequence(tokenize(field), sequence));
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
    fields.forEach((tokens, index) => {
      if (tokens.some((token) => near(needle, token))) best = Math.max(best, 3 - index);
    });
    if (!best) return 0;
    score += best;
  }
  return score;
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
    sharedPrefix(left, right) >= 3 &&
    editDistance(left, right) === 1
  );
}

function querySequences(query: string) {
  const normalized = normalizeText(query);
  const sequences = new Map<string, string[]>();
  const add = (tokens: string[]) => {
    if (!tokens.length || sequences.size >= 32) return;
    sequences.set(tokens.join('\0'), tokens);
  };
  add(tokenize(normalized));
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
        if (next.length >= 32) return next;
      }
    }
    combos = next;
  }
  return combos;
}

function synonymPhrases(phrase: string) {
  const key = normalizeText(phrase);
  const group = synonymGroups.find((items) => items.some((item) => normalizeText(item) === key));
  if (!group) return [];
  return group.map((item) => normalizeText(item)).filter((item) => item && item !== key);
}

function tokenize(value: string) {
  return normalizeText(value).split(' ').filter(Boolean);
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let corner = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const upper = row[j] ?? 0;
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      const next = Math.min(upper + 1, (row[j - 1] ?? 0) + 1, corner + cost);
      row[j] = next;
      corner = upper;
    }
  }
  return row[right.length] ?? 2;
}
