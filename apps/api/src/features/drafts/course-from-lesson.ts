import type { z } from 'zod';
import type { privateLesson } from './schemas.js';

// Keep the user's material intact. The author finishes the final assessment before release.
export function courseFromLesson(lesson: z.infer<typeof privateLesson>, sourceId: string) {
  const topic = 'topic-' + sourceId,
    course = 'course-' + sourceId,
    point = topic + '-intro';
  const { title, objective, explanation, workedExample } = lesson;
  const skills = lesson.skillMap?.skills ?? [];
  const strong = skills.filter((skill) => skill.level !== null && skill.level >= 4);
  const weak = skills.filter((skill) => skill.level !== null && skill.level < 4);
  const description = [
    objective,
    strong.length
      ? `The learner can already do: ${strong.map((skill) => `${skill.label} (${skill.level}/5)`).join(', ')}.`
      : '',
    weak.length
      ? `Focus on: ${weak.map((skill) => `${skill.label} (${skill.level}/5)`).join(', ')}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const exercises = lesson.questions.map((q, i) => ({
    id: topic + '-q' + (i + 1),
    type: 'mc',
    role: i === 0 ? 'basics' : 'practice',
    dimension: 'conceptual',
    difficulty: 1,
    est_minutes: 1,
    prompt: q.prompt,
    solution: q.feedback,
    options: q.options.map((text, j) => ({
      id: 'option-' + (j + 1),
      text,
      correct: j === q.correctIndex,
      feedback: q.feedback,
    })),
  }));
  const files: Record<string, unknown> = {
    'curriculum.yaml': {
      schedule: { mon: 15, tue: 15, wed: 15, thu: 15, fri: 15, sat: 15, sun: 15 },
      domains: [{ id: 'main', title, description: objective }],
      courses: [course],
      default_course: course,
      subject: { title },
    },
    ['courses/' + course + '.yaml']: {
      id: course,
      title,
      description,
      ...(strong.length
        ? { entrySkills: strong.map((skill) => ({ skill: `${skill.label} (${skill.level}/5)` })) }
        : {}),
      outcomes: [objective],
      units: [{ title, concepts: [topic] }],
    },
    'concepts/main.yaml': {
      domain: 'main',
      concepts: [
        {
          id: topic,
          title,
          description: objective,
          difficulty: 1,
          est_minutes: 10,
          goal_weight: 1,
          dimensions: ['conceptual'],
          prereqs: [],
          related: [],
          objectives: [{ text: objective, dimension: 'conceptual' }],
          projects: [],
          sources: [],
          status: 'authored',
        },
      ],
    },
    ['lessons/' + topic + '.yaml']: {
      concept: topic,
      version: 3,
      objective,
      where_this_fits: explanation,
      knowledge_points: [
        {
          id: point,
          title,
          explain: explanation,
          worked: workedExample,
          problems: exercises.map((q) => q.id),
        },
      ],
      summary: objective,
      final: topic + '-final',
    },
    ['exercises/' + topic + '.yaml']: { concept: topic, exercises },
    'sources/index.yaml': { sources: [] },
    'notation.yaml': { terms: [] },
  };
  return Object.fromEntries(
    Object.entries(files).map(([path, document]) => [path, JSON.stringify(document, null, 2)]),
  );
}
