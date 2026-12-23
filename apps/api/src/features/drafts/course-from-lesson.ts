import type { z } from 'zod';
import {
  clipWords,
  courseSafeProse,
  needsLessonOnly,
  sanitizePackValue,
  uniqueOptionTexts,
  wordList,
} from './course-from-lesson-text.js';
import type { privateLesson } from './schemas.js';

// Matches the authored-course review pool. Keep this in the generator so drafts export cleanly.
const MIN_REVIEW_QUESTIONS = 5;
const MIN_WHERE_WORDS = 30;
const MAX_WHERE_WORDS = 130;
const MAX_EXPLAIN_WORDS = 380;

type Lesson = z.infer<typeof privateLesson>;
type Question = Lesson['questions'][number];

function whereThisFits(lesson: Lesson) {
  const pad =
    'This lesson teaches the main idea, shows one complete example, and then checks the same idea with short questions. Read the explanation and the example together before you answer.';
  let text = [lesson.explanation, lesson.objective, lesson.workedExample]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');
  while (wordList(text).length < MIN_WHERE_WORDS) text = `${text} ${pad}`.trim();
  text = clipWords(text, MAX_WHERE_WORDS);
  while (wordList(text).length < MIN_WHERE_WORDS) text = `${text} ${pad}`.trim();
  return clipWords(text, MAX_WHERE_WORDS);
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
    const template = templates[index % templates.length];
    extras.push(
      index < templates.length
        ? template
        : {
            ...template,
            prompt: `${template.prompt} (${index + 1})`,
          },
    );
  }
  return extras;
}

// Keep the user's material, then add the review questions and final assessment the course format requires.
function buildTopic(lesson: Lesson, sourceId: string) {
  const topic = `topic-${sourceId}`,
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
    choiceExercise(
      `${topic}-q${index + 1}`,
      index === 0 ? 'basics' : 'practice',
      question,
      needsLessonOnly(question.prompt),
    ),
  );
  // The core final counts toward the review pool, so pad only the remaining gap.
  const reviewSourceCount = sourceExercises.filter((exercise) => !exercise.lesson_only).length;
  const extraQuestions = paddedReviewQuestions(
    lesson,
    Math.max(0, MIN_REVIEW_QUESTIONS - reviewSourceCount - 1),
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
  const modelAnswer = courseSafeProse(
    [objective, explanation, workedExample]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' '),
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
      solution: modelAnswer,
      rubric: [
        {
          id: 'main-idea',
          criterion: 'States the main idea and why it matters.',
          weight: 1,
          required: true,
        },
      ],
      exemplar: modelAnswer,
    },
  ];
  const pointTitle = title.replaceAll('$', '').trim() || 'Main idea';
  return {
    description,
    entrySkills: strong.map((skill) => `${skill.label} (${skill.level}/5)`),
    concept: {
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
    files: {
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
        summary: `${objective}\n\n**Next** Practice these questions, then review the same idea later.`,
        final: finalId,
      },
      [`exercises/${topic}.yaml`]: { concept: topic, exercises },
    },
  };
}

export function courseFromLesson(lesson: Lesson, sourceId: string) {
  return courseFromLessons([{ lesson, id: sourceId }], lesson.title, sourceId);
}

export function courseFromLessons(
  lessons: { lesson: Lesson; id: string }[],
  title: string,
  sourceId: string,
) {
  const course = `course-${sourceId}`;
  const topics = lessons.map(({ lesson, id }) => buildTopic(lesson, id));
  const concepts = topics.map((topic) => topic.concept);
  const outcomes = concepts.map((concept) => concept.description);
  const skills = new Set(topics.flatMap((topic) => topic.entrySkills));
  const files: Record<string, unknown> = {
    'curriculum.yaml': {
      schedule: { mon: 15, tue: 15, wed: 15, thu: 15, fri: 15, sat: 15, sun: 15 },
      domains: [{ id: 'main', title, description: outcomes.join(' ') }],
      courses: [course],
      default_course: course,
      subject: { title },
    },
    [`courses/${course}.yaml`]: {
      id: course,
      title,
      description: topics.map((topic) => topic.description).join(' '),
      ...(skills.size ? { entrySkills: Array.from(skills, (skill) => ({ skill })) } : {}),
      outcomes,
      units: [{ title, concepts: concepts.map((concept) => concept.id) }],
    },
    'concepts/main.yaml': { domain: 'main', concepts },
    'sources/index.yaml': { sources: [] },
    'notation.yaml': { terms: [] },
  };
  for (const topic of topics) Object.assign(files, topic.files);
  return Object.fromEntries(
    Object.entries(files).map(([path, document]) => [
      path,
      JSON.stringify(sanitizePackValue(document), null, 2),
    ]),
  );
}
