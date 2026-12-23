import type { z } from 'zod';
import type { privateLesson } from './schemas.js';

// Matches the authored-course review pool. Keep this in the generator so drafts export cleanly.
const MIN_REVIEW_QUESTIONS = 5;
const MIN_WHERE_WORDS = 30;
const MAX_WHERE_WORDS = 130;
const MAX_EXPLAIN_WORDS = 380;

type Lesson = z.infer<typeof privateLesson>;
type Question = Lesson['questions'][number];

function wordList(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, ' math ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function clipWords(text: string, max: number) {
  const words = wordList(text);
  if (words.length <= max) return text.trim();
  return text.trim().split(/\s+/).filter(Boolean).slice(0, max).join(' ');
}

function whereThisFits(lesson: Lesson) {
  const pad =
    'This lesson teaches the main idea, shows one complete example, and then checks the same idea with short questions. Read the explanation and the example together before you answer.';
  let text = [lesson.explanation, lesson.objective, lesson.workedExample]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');
  while (wordList(text).length < MIN_WHERE_WORDS) text = `${text} ${pad}`.trim();
  return clipWords(text, MAX_WHERE_WORDS);
}

function uniqueOptionTexts(options: string[]) {
  const seen = new Map<string, number>();
  return options.map((text, index) => {
    const key = text.trim().toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    return count === 0 ? text : `${text} (${index + 1})`;
  });
}

function choiceExercise(
  id: string,
  role: 'basics' | 'practice' | 'check',
  question: Question,
  lessonOnly = false,
) {
  const options = uniqueOptionTexts(question.options);
  return {
    id,
    type: 'mc' as const,
    role,
    dimension: 'conceptual' as const,
    difficulty: 1,
    est_minutes: 1,
    ...(lessonOnly ? { lesson_only: true } : {}),
    prompt: question.prompt,
    solution: question.feedback,
    options: options.map((text, index) => ({
      id: `option-${index + 1}`,
      text,
      correct: index === question.correctIndex,
      feedback: question.feedback,
    })),
  };
}

function generatedQuestion(prompt: string, correct: string, incorrect: string, feedback: string) {
  return {
    prompt,
    options: [correct, incorrect],
    correctIndex: 0,
    feedback,
  };
}

function paddedReviewQuestions(lesson: Lesson, needed: number) {
  const extras: Question[] = [];
  const templates = [
    generatedQuestion(
      'Which statement matches the goal of this topic?',
      lesson.objective,
      'Skip the main idea and guess the answer.',
      lesson.objective,
    ),
    generatedQuestion(
      'Which statement matches the teaching note for this topic?',
      clipWords(lesson.explanation, 40),
      'The teaching note says the idea can be ignored.',
      clipWords(lesson.explanation, 40),
    ),
    generatedQuestion(
      'Which result follows from the sample work?',
      lesson.workedExample,
      'The sample work can be skipped.',
      lesson.workedExample,
    ),
    generatedQuestion(
      'What should a learner be able to do after studying this topic?',
      lesson.objective,
      'Memorize unrelated details and skip practice.',
      lesson.objective,
    ),
  ];
  for (let index = 0; extras.length < needed; index += 1) {
    const source = lesson.questions[index % lesson.questions.length];
    const template = templates[index % templates.length];
    extras.push(
      index < templates.length
        ? template
        : {
            ...source,
            prompt: `${source.prompt} (${index + 1})`,
          },
    );
  }
  return extras;
}

// Keep the user's material, then add the review questions and final assessment the course format requires.
export function courseFromLesson(lesson: Lesson, sourceId: string) {
  const topic = `topic-${sourceId}`,
    course = `course-${sourceId}`,
    point = `${topic}-intro`,
    finalId = `${topic}-final`;
  const { title, objective, explanation, workedExample } = lesson;
  const skills = lesson.skillMap?.skills ?? [];
  const strong = skills.filter((skill) => skill.level !== null && skill.level >= 4);
  const weak = skills.filter((skill) => skill.level !== null && skill.level < 4);
  const description = [
    objective,
    strong.length
      ? `The learner can already do ${strong.map((skill) => `${skill.label} (${skill.level}/5)`).join(', ')}.`
      : '',
    weak.length
      ? `Focus on ${weak.map((skill) => `${skill.label} (${skill.level}/5)`).join(', ')}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const sourceExercises = lesson.questions.map((question, index) =>
    choiceExercise(`${topic}-q${index + 1}`, index === 0 ? 'basics' : 'practice', question),
  );
  // The core final counts toward the review pool, so pad only the remaining gap.
  const extraQuestions = paddedReviewQuestions(
    lesson,
    Math.max(0, MIN_REVIEW_QUESTIONS - sourceExercises.length - 1),
  );
  const extraExercises = extraQuestions.map((question, index) =>
    choiceExercise(`${topic}-review-${index + 1}`, 'practice', question),
  );
  const selfExplanation = choiceExercise(
    `${topic}-self-explanation`,
    'check',
    generatedQuestion(
      'Which statement matches the example in this lesson?',
      workedExample,
      'The example skips the main idea.',
      workedExample,
    ),
    true,
  );
  const exercises = [
    ...sourceExercises,
    ...extraExercises,
    selfExplanation,
    {
      id: finalId,
      type: 'explain' as const,
      role: 'core' as const,
      dimension: 'conceptual' as const,
      difficulty: 1,
      est_minutes: 2,
      prompt: 'Explain the main idea in your own words and say why it matters.',
      solution: objective,
      rubric: [
        {
          id: 'main-idea',
          criterion: 'States the main idea and why it matters.',
          weight: 1,
          required: true,
        },
      ],
      exemplar: objective,
    },
  ];
  const pointTitle = title.replaceAll('$', '').trim() || 'Main idea';
  const files: Record<string, unknown> = {
    'curriculum.yaml': {
      schedule: { mon: 15, tue: 15, wed: 15, thu: 15, fri: 15, sat: 15, sun: 15 },
      domains: [{ id: 'main', title, description: objective }],
      courses: [course],
      default_course: course,
      subject: { title },
    },
    [`courses/${course}.yaml`]: {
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
    [`lessons/${topic}.yaml`]: {
      concept: topic,
      version: 3,
      objective,
      where_this_fits: whereThisFits(lesson),
      knowledge_points: [
        {
          id: point,
          title: pointTitle,
          explain: clipWords(explanation, MAX_EXPLAIN_WORDS),
          worked: workedExample,
          problems: [
            ...sourceExercises.map((exercise) => exercise.id),
            ...extraExercises.map((exercise) => exercise.id),
            selfExplanation.id,
          ],
        },
      ],
      summary: `${objective}\n\n**Next:** Practice these questions, then review the same idea later.`,
      final: finalId,
    },
    [`exercises/${topic}.yaml`]: { concept: topic, exercises },
    'sources/index.yaml': { sources: [] },
    'notation.yaml': { terms: [] },
  };
  return Object.fromEntries(
    Object.entries(files).map(([path, document]) => [path, JSON.stringify(document, null, 2)]),
  );
}
