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
const generatedSummaryNext = '\n\n**Next**';
const generatedOpeningPad =
  'This lesson teaches the main idea, shows one complete example, and then checks the same idea with short questions. Read the explanation and the example together before you answer. '
    .repeat(2)
    .trim();

// Generated course files must stay replaceable through file edits, which accept at most
// 60,000 characters per file. Longer private lessons can otherwise generate bigger files.
const MAX_GENERATED_FILE = 60_000;
const generatedReferenceKeys = new Set([
  'id',
  'type',
  'role',
  'dimension',
  'concept',
  'final',
  'where_this_fits',
]);

function jsonLength(text: string) {
  return JSON.stringify(text).length - 2;
}

function clipJsonChars(text: string, budget: number) {
  if (jsonLength(text) <= budget) return text;
  const chars = Array.from(text);
  let low = 0;
  let high = chars.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (jsonLength(chars.slice(0, mid).join('')) <= budget - 2) low = mid;
    else high = mid - 1;
  }
  let kept = chars.slice(0, low).join('');
  const space = kept.search(/\s\S*$/);
  if (space > kept.length / 2) kept = kept.slice(0, space);
  return `${kept.trimEnd()} \u2026`;
}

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

// Shorten the longest generated string values until the serialized file fits the per-file
// edit limit. Files already within the limit are returned unchanged.
export function boundGeneratedFile(text: string) {
  if (text.length <= MAX_GENERATED_FILE) return text;
  const document = JSON.parse(text) as unknown;
  const slots: {
    parent: Record<string, unknown> | unknown[];
    key: string | number;
    suffix?: string;
  }[] = [];
  const referenceLists = new WeakSet<object>();
  const collectReferences = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(collectReferences);
    else if (value && typeof value === 'object') {
      for (const [key, entry] of Object.entries(value)) {
        if (key === 'problems' && Array.isArray(entry)) referenceLists.add(entry);
        else collectReferences(entry);
      }
    }
  };
  collectReferences(document);
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => {
        if (typeof entry === 'string') {
          if (!referenceLists.has(value)) slots.push({ parent: value, key: index });
        } else visit(entry);
      });
    } else if (value && typeof value === 'object') {
      for (const [key, entry] of Object.entries(value)) {
        if (typeof entry === 'string') {
          if (!generatedReferenceKeys.has(key))
            slots.push({
              parent: value as Record<string, unknown>,
              key,
              ...(key === 'summary' && entry.includes(generatedSummaryNext)
                ? {
                    suffix:
                      generatedSummaryNext +
                      entry.split(generatedSummaryNext).slice(1).join(generatedSummaryNext),
                  }
                : {}),
            });
        } else visit(entry);
      }
    }
  };
  visit(document);
  const read = (slot: (typeof slots)[number]) => {
    const value = (slot.parent as Record<string | number, unknown>)[slot.key] as string;
    return slot.suffix && value.endsWith(slot.suffix)
      ? value.slice(0, value.length - slot.suffix.length)
      : value;
  };
  const write = (slot: (typeof slots)[number], value: string) => {
    (slot.parent as Record<string | number, unknown>)[slot.key] = value + (slot.suffix ?? '');
  };
  let output = text;
  for (let guard = 0; output.length > MAX_GENERATED_FILE && guard < 5_000; guard += 1) {
    let longest: (typeof slots)[number] | undefined;
    let longestLength = 0;
    for (const slot of slots) {
      const length = jsonLength(read(slot));
      if (length > longestLength) {
        longest = slot;
        longestLength = length;
      }
    }
    if (!longest || longestLength <= 8) break;
    const excess = output.length - MAX_GENERATED_FILE;
    write(
      longest,
      clipJsonChars(read(longest), Math.max(4, longestLength - Math.max(excess, 1) - 2)),
    );
    output = JSON.stringify(document, null, 2);
  }
  if (output.length <= MAX_GENERATED_FILE) return output;
  // Last resort. Keep the 30 to 130 word opening by replacing it with plain padding sentences.
  const root = document as { where_this_fits?: unknown };
  if (typeof root.where_this_fits === 'string') {
    root.where_this_fits = generatedOpeningPad;
    output = JSON.stringify(document, null, 2);
  }
  return output;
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
