import { expect, test } from 'vitest';
import type { z } from 'zod';
import { boundGeneratedFile, courseFromLesson, courseFromLessons } from './course-from-lesson.js';
import { courseDraftIssues } from './course-issues.js';
import type { privateLesson } from './schemas.js';

const sourceId = '11111111-1111-4111-8111-111111111111';

function lessonWithQuestions(count: number): z.infer<typeof privateLesson> {
  return {
    title: 'Map scales',
    objective: 'Convert a distance on a plan to a real distance.',
    explanation: 'Every centimetre on the plan represents a fixed distance in the room.',
    workedExample: 'A 3 cm line represents 300 cm, or 3 m.',
    questions: Array.from({ length: count }, (_, index) => ({
      prompt: `How far does a ${index + 2} cm line represent?`,
      options: [`${index + 2} m`, `${(index + 2) * 10} m`],
      correctIndex: 0,
      feedback: 'Multiply by 100, then convert centimetres to metres.',
    })),
  };
}

function exportedIssues(count: number) {
  return courseDraftIssues(courseFromLesson(lessonWithQuestions(count), sourceId));
}

test.each([1, 3, 4, 5, 6])(
  'a lesson with %s questions becomes an exportable course draft',
  (count) => {
    const files = courseFromLesson(lessonWithQuestions(count), sourceId);
    const issues = courseDraftIssues(files);
    const joined = issues.join('\n');
    expect(issues).toEqual([]);
    expect(joined).not.toContain('check block references missing exercise');
    expect(joined).not.toContain('reviews need at least 5');
    expect(joined).not.toContain('authored concept has no review-eligible exercise');
    const lesson = JSON.parse(files[`lessons/topic-${sourceId}.yaml`]);
    const exercises = JSON.parse(files[`exercises/topic-${sourceId}.yaml`]).exercises as {
      id: string;
      type: string;
      role: string;
      lesson_only?: boolean;
    }[];
    expect(lesson.final).toBe(`topic-${sourceId}-final`);
    expect(exercises).toContainEqual(
      expect.objectContaining({
        id: lesson.final,
        type: 'explain',
        role: 'core',
      }),
    );
    expect(
      exercises.some((exercise) => exercise.role === 'core' || exercise.role === 'review'),
    ).toBe(true);
    const reviewCount = exercises.filter(
      (exercise) =>
        ['review', 'core', 'practice', 'transfer', 'basics'].includes(exercise.role) &&
        !exercise.lesson_only,
    ).length;
    expect(reviewCount).toBeGreaterThanOrEqual(5);
  },
);

test('short lessons still export after padding review questions', () => {
  expect(exportedIssues(3)).toEqual([]);
  expect(exportedIssues(4)).toEqual([]);
});

test('code-heavy explanations still meet the where_this_fits word count', () => {
  const lesson = lessonWithQuestions(3);
  lesson.explanation = [
    '```',
    Array.from({ length: 110 }, (_, index) => `code${index}`).join(' '),
    '```',
    Array.from({ length: 140 }, (_, index) => `word${index}`).join(' '),
  ].join('\n');
  const files = courseFromLesson(lesson, sourceId);
  expect(courseDraftIssues(files)).toEqual([]);
  const teaching = JSON.parse(files[`lessons/topic-${sourceId}.yaml`]);
  const counted = teaching.where_this_fits
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, ' math ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  expect(counted).toBeGreaterThanOrEqual(30);
  expect(counted).toBeLessThanOrEqual(130);
});

test('negative worked examples and duplicate options still export', () => {
  const lesson = lessonWithQuestions(3);
  lesson.workedExample = 'Subtract 3 from 1 to get -2.';
  lesson.questions[0].options = ['x', 'x', 'x (2)'];
  lesson.questions[0].correctIndex = 0;
  const files = courseFromLesson(lesson, sourceId);
  expect(courseDraftIssues(files)).toEqual([]);
  const exercises = JSON.parse(files[`exercises/topic-${sourceId}.yaml`]).exercises as {
    id: string;
    options?: { text: string }[];
    exemplar?: string;
  }[];
  const selfExplanation = exercises.find((exercise) => exercise.id.endsWith('-self-explanation'));
  expect(selfExplanation?.options?.some((option) => option.text.includes('$-2$'))).toBe(true);
  const first = exercises.find((exercise) => exercise.id.endsWith('-q1'));
  const texts = first?.options?.map((option) => option.text.trim().toLowerCase()) ?? [];
  expect(new Set(texts).size).toBe(texts.length);
  const final = exercises.find((exercise) => exercise.id.endsWith('-final'));
  expect(final?.exemplar).toContain(lesson.explanation);
  expect(final?.exemplar).toContain(lesson.workedExample);
});

test('mixed numbers, plain maths, currency, and lesson-only prompts still export', () => {
  const lesson = lessonWithQuestions(3);
  lesson.explanation =
    'A drop of $5 dollars is written without a currency mark, and x_1 stays in maths.';
  lesson.questions[0].prompt = 'Use the worked example to choose the matching distance.';
  lesson.questions[0].options = ['1 and -1', 'x_1', '$3$ and 4'];
  lesson.questions[0].correctIndex = 0;
  const files = courseFromLesson(lesson, sourceId);
  expect(courseDraftIssues(files)).toEqual([]);
  const exercises = JSON.parse(files[`exercises/topic-${sourceId}.yaml`]).exercises as {
    id: string;
    lesson_only?: boolean;
    options?: { text: string }[];
  }[];
  const first = exercises.find((exercise) => exercise.id.endsWith('-q1'));
  expect(first?.lesson_only).toBe(true);
  expect(first?.options?.map((option) => option.text)).toEqual([
    '$1$ and $-1$',
    '$x_1$',
    '$3$ and $4$',
  ]);
  const reviewCount = exercises.filter(
    (exercise) =>
      ['review', 'core', 'practice', 'transfer', 'basics'].includes(
        (exercise as { role?: string }).role ?? '',
      ) && !exercise.lesson_only,
  ).length;
  expect(reviewCount).toBeGreaterThanOrEqual(5);
});

test('nine identical topics keep separate checks, finals and review pools', () => {
  const sources = Array.from({ length: 9 }, (_, index) => {
    const lesson = lessonWithQuestions(3 + (index % 2));
    if (!index)
      for (const question of lesson.questions)
        question.prompt = 'Use the worked example to choose a distance.';
    return { lesson, id: `source-${index}` };
  });
  const files = courseFromLessons(sources, 'Scale drawings', sourceId);
  expect(courseDraftIssues(files)).toEqual([]);
  const topics = sources.map(({ id }) => `topic-${id}`);
  const course = JSON.parse(files[`courses/course-${sourceId}.yaml`]);
  expect(course.units).toEqual([{ title: 'Scale drawings', concepts: topics }]);
  const seen = new Set<string>();
  for (const topic of topics) {
    const teaching = JSON.parse(files[`lessons/${topic}.yaml`]);
    const exercises = JSON.parse(files[`exercises/${topic}.yaml`]).exercises as {
      id: string;
      role: string;
      dimension: string;
      lesson_only?: boolean;
    }[];
    const ids = exercises.map((exercise) => exercise.id);
    expect(ids).toEqual([...teaching.knowledge_points[0].problems, teaching.final]);
    for (const id of ids) {
      expect(seen.has(id)).toBe(false);
      seen.add(id);
    }
    expect(
      exercises.filter(
        (e) =>
          e.dimension === 'conceptual' &&
          ['basics', 'practice', 'core'].includes(e.role) &&
          !e.lesson_only,
      ),
    ).toHaveLength(5);
  }
});

const fill = (unit: string, length: number) =>
  unit.repeat(Math.ceil(length / unit.length)).slice(0, length);

test.each(['Explain this idea. ', '\\\\', '"quoted" \\ text ', 'é'])(
  'a maximum length private lesson builds course files within the 60,000 character edit limit (%j)',
  (unit) => {
    for (const count of [1, 20]) {
      const lesson: z.infer<typeof privateLesson> = {
        ...lessonWithQuestions(count),
        objective: fill(unit, 2000),
        explanation: fill(unit, 24000),
        workedExample: fill(unit, 6000),
        questions: Array.from({ length: count }, (_, index) => ({
          prompt: fill(`Question ${index} ${unit}`, 2000),
          options: Array.from({ length: 8 }, (_, option) => fill(`${option} ${unit}`, 2000)),
          correctIndex: 0,
          feedback: fill(`Feedback ${unit}`, 2000),
        })),
      };
      const files = Object.fromEntries(
        Object.entries(courseFromLesson(lesson, sourceId)).map(([path, text]) => [
          path,
          boundGeneratedFile(text),
        ]),
      );
      for (const text of Object.values(files)) expect(text.length).toBeLessThanOrEqual(60000);
      expect(courseDraftIssues(files)).toEqual([]);
    }
  },
);

test('a short private lesson keeps its generated summary and references intact', () => {
  const files = courseFromLesson(lessonWithQuestions(3), sourceId);
  const teaching = JSON.parse(files[`lessons/topic-${sourceId}.yaml`]);
  expect(teaching.summary).toContain('\n\n**Next**');
  expect(JSON.stringify(files)).not.toContain('…');
});
