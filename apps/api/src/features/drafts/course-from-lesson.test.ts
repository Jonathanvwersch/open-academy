import { expect, test } from 'vitest';
import type { z } from 'zod';
import { courseFromLesson } from './course-from-lesson.js';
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
