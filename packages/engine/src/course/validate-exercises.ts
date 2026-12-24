import { parse as parseExpression } from 'mathjs';
import { gradeExpression } from '../lessons/grading/expression.js';
import { gradeNumeric } from '../lessons/grading/numeric.js';
import { seededRandom } from '../seeded-random.js';
import { formatTemplateNumber, instantiateExercise, isTemplate } from './templates.js';
import type { ContentIssue, ContentSourceData } from './types.js';
import {
  addIssue,
  type ConceptEntry,
  type ExerciseEntry,
  type LessonEntry,
  messageOf,
  stringValues,
  validateContentText,
} from './validate-utils.js';

const LESSON_CONTEXT_PROMPT =
  /worked example|\bin our example\b|\bthe worked\b|\bin steps? \d|\bsteps? \d\b|\bthis step\b|\bin the picture\b|\bin the table\b|\bthe lesson'?s?\b|\bin the lesson\b|taught in the lesson|the car example|\bthe [\w-]+ (?:example|picture|argument|calculation)\b|\bthe example's\b/i;
// Project reflections also enter standalone review pools. A learner's previous lab output is absent there.
const PERSONAL_PLOT_REFERENCE =
  /\b(?:using|looking at|refer to|based on) your (?:[\w-]+ ){0,4}(?:plots?|graphs?|charts?)\b/i;
const SHARED_CONTEXT_REFERENCE =
  /\b(?:in|from|according to|using) the (table|example|argument|calculation)\b/gi;

function sharedContextContainsReference(context: string, item: string): boolean {
  if (item === 'table') {
    return /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)+\|?\s*$/m.test(context);
  }
  return new RegExp(`\\b${item}\\b`, 'i').test(context);
}

const MATH_PROSE_KEYS = new Set([
  'criterion',
  'exemplar',
  'text',
  'feedback',
  'prompt',
  'hints',
  'solution',
]);
const PLAIN_TEXT_MATH =
  /(?<![A-Za-z_])[A-Za-z]_(?:[({]|(?:[A-Za-z]|\d+)(?!\w))|[A-Za-z][\u2080-\u2089]|[∇θ‖]/u;
function mathOrCode() {
  return /\$\$[\s\S]*?\$\$|\$[^$]*\$|```[\s\S]*?```|~~~[\s\S]*?~~~|(`+)[\s\S]*?\1/g;
}

function outsideUnixPaths(text: string): string {
  return text.replace(/(?<![\w/])(?:~|\.{1,2})?\/(?:[\w.-]+\/)+[\w.-]+/g, ' ');
}

function maskMathAndCode(text: string): string {
  return text.replace(mathOrCode(), (segment) => ' '.repeat(segment.length));
}

function containsPlainTextMath(value: unknown, key?: string): boolean {
  if (typeof value === 'string') {
    if (!key || !MATH_PROSE_KEYS.has(key)) return false;
    return PLAIN_TEXT_MATH.test(outsideUnixPaths(maskMathAndCode(value)));
  }
  if (Array.isArray(value)) return value.some((entry) => containsPlainTextMath(entry, key));
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([childKey, child]) =>
      containsPlainTextMath(child, childKey),
    );
  }
  return false;
}

function mixedNumberFormatting(text: string): string | null {
  const numberTokens: Array<{
    kind: 'math' | 'plain';
    start: number;
    end: number;
  }> = [];
  const mathSegments = [...text.matchAll(/\$[^$]*\$/g)];

  for (const match of mathSegments) {
    const segment = match[0];
    if (!/^\$\s*[+\-\u2212]?\s*\d+(?:\.\d+)?\s*\$$/.test(segment)) continue;
    const start = match.index ?? 0;
    numberTokens.push({ kind: 'math', start, end: start + segment.length });
  }

  const withoutMath = maskMathAndCode(text);
  for (const match of withoutMath.matchAll(/(?<![\w.])[+-]?\d+(?:\.\d+)?(?![\w]|\.\d)/g)) {
    const start = match.index ?? 0;
    numberTokens.push({ kind: 'plain', start, end: start + match[0].length });
  }

  numberTokens.sort((left, right) => left.start - right.start);
  for (let index = 0; index < numberTokens.length - 1; index += 1) {
    const left = numberTokens[index];
    const right = numberTokens[index + 1];
    if (!left || !right || left.kind === right.kind) continue;
    const joiner = text.slice(left.end, right.start);
    if (/^\s*(?:,\s*(?:and|or)\s+|,|\s+and\s+|\s+or\s+)\s*$/i.test(joiner)) {
      return text.slice(left.start, right.end);
    }
  }
  return null;
}

const cliCommand = /\b(?:kill|pkill|killall|tail|head|nice|chmod|signal|flag)\s*\(?\s*$/i;
const cliPrompt =
  /\b(?:cli|unix|linux|posix|shell|bash|terminal|command[- ](?:line|flags?)|kill|pkill|killall|chmod|chown|umask|sshd?|systemd|process(?:es)?)\b/i;

function plainNegativeNumber(text: string, prompt: string): string | null {
  const prose = outsideUnixPaths(maskMathAndCode(text));
  for (const match of prose.matchAll(/(?<![\w.)\]])[-\u2212]\d+(?:\.\d+)?/g)) {
    const number = match[0];
    if (/^-\d+$/.test(number)) {
      const prefix = prose.slice(0, match.index);
      if (cliCommand.test(prefix) || /\bSIG[A-Z]+\s*\(?\s*$/.test(prefix)) continue;
      if (/(?:^|\s)[A-Za-z][\w.-]+\/$/.test(prefix)) continue;
      if (prose.trim() === number && (cliPrompt.test(prompt) || /\bSIG[A-Z]+\b/.test(prompt)))
        continue;
      if (
        /^-[0-7]{3,4}$/.test(number) &&
        /\b(?:permissions?|octal|chmod|umask|file\s+mode)\b/i.test(prefix)
      )
        continue;
    }
    return number;
  }
  return null;
}

type ExerciseDefinition = ContentSourceData['exercises'][number]['value'];

export function validateExerciseRules(
  exercise: ExerciseDefinition,
  file: string,
  issues: ContentIssue[],
  { sharedContext }: { sharedContext?: string } = {},
) {
  if (exercise.type === 'explain') {
    const requiredCount = exercise.rubric.filter((criterion) => criterion.required).length;
    const totalCount = exercise.rubric.length;
    if (requiredCount > 4 || totalCount > 6) {
      addIssue(
        issues,
        file,
        exercise.id,
        `explain rubric has ${requiredCount} required and ${totalCount} total criteria; limits are 4 required and 6 total`,
      );
    }
  }
  if (exercise.type === 'mc') {
    if (!exercise.options.some((option) => option.correct)) {
      addIssue(
        issues,
        file,
        exercise.id,
        'multiple-choice exercise must have at least one correct option',
      );
    }
    const optionTexts = new Set<string>();
    for (const option of exercise.options) {
      const normalizedText = option.text.trim().toLowerCase();
      if (optionTexts.has(normalizedText)) {
        addIssue(issues, file, exercise.id, 'multiple-choice option texts must be unique');
        break;
      }
      optionTexts.add(normalizedText);
    }
    if (exercise.role !== 'diagnostic' && exercise.role !== 'basics') {
      for (const option of exercise.options) {
        if (!option.correct && !option.feedback?.trim()) {
          addIssue(
            issues,
            file,
            exercise.id,
            `incorrect option "${option.id}" must include feedback`,
          );
        }
      }
    }
    for (const option of exercise.options) {
      const mixedNumbers = mixedNumberFormatting(option.text);
      if (mixedNumbers) {
        addIssue(
          issues,
          file,
          exercise.id,
          `option "${option.id}" mixes plain and maths numbers (${JSON.stringify(mixedNumbers)}); write them all in maths, e.g. "$3$ and $-2$"`,
        );
      }
      const plainNegative = plainNegativeNumber(option.text, exercise.prompt);
      if (plainNegative) {
        addIssue(
          issues,
          file,
          exercise.id,
          `option "${option.id}" writes a negative number in plain text (${JSON.stringify(plainNegative)}); write it in maths, e.g. "$-1$"`,
        );
      }
    }
  }
  if (exercise.type === 'debug' && !exercise.fix_options.some((option) => option.correct)) {
    addIssue(issues, file, exercise.id, 'debug exercise must have at least one correct fix option');
  }
  if (exercise.type === 'expression') {
    if (!isTemplate(exercise)) {
      const grade = gradeExpression(exercise, exercise.answer, {
        random: seededRandom(0x5eed1234),
      });
      if (grade.status !== 'graded' || grade.correct !== 1) {
        addIssue(
          issues,
          file,
          exercise.id,
          `expression answer does not grade as correct against itself: ${grade.feedback}`,
        );
      }
    }
    for (const commonWrong of exercise.common_wrong ?? []) {
      try {
        parseExpression(commonWrong.answer);
      } catch (error) {
        addIssue(
          issues,
          file,
          exercise.id,
          `common_wrong expression does not parse: ${messageOf(error)}`,
        );
      }
    }
  }
  const prompt =
    sharedContext === undefined
      ? exercise.prompt
      : exercise.prompt.replace(SHARED_CONTEXT_REFERENCE, (reference, item: string) =>
          sharedContextContainsReference(sharedContext, item) ? '' : reference,
        );
  if (
    exercise.role !== 'diagnostic' &&
    !exercise.lesson_only &&
    (LESSON_CONTEXT_PROMPT.test(prompt) || PERSONAL_PLOT_REFERENCE.test(prompt))
  ) {
    addIssue(
      issues,
      file,
      exercise.id,
      'exercise prompt references lesson-only context; set lesson_only: true or make it stand alone',
    );
  }
  if (containsPlainTextMath(exercise)) {
    addIssue(issues, file, exercise.id, 'plain-text maths; wrap in $…$');
  }
  for (const text of stringValues(exercise)) {
    validateContentText(text, file, exercise.id, issues);
  }
}

export function validateExercises(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, ConceptEntry>,
) {
  const exercises = new Map<string, ExerciseEntry>();
  for (const entry of data.exercises) {
    const { value, concept, file } = entry;
    if (!concepts.has(concept)) {
      addIssue(issues, file, value.id, `unknown concept "${concept}"`);
    }
    if (exercises.has(value.id)) {
      addIssue(issues, file, value.id, 'duplicate exercise id');
    }
    exercises.set(value.id, entry);
    validateExerciseRules(value, file, issues);
  }
  return exercises;
}

export function validateExerciseKnowledgePointReferences(
  data: ContentSourceData,
  issues: ContentIssue[],
  lessonsByConcept: Map<string, LessonEntry>,
  references: Map<string, number>,
) {
  for (const { value: exercise, concept, file } of data.exercises) {
    if (exercise.role !== 'recall') continue;
    const lesson = lessonsByConcept.get(concept)?.value;
    if (
      !exercise.knowledge_point ||
      !lesson?.knowledge_points?.some((point) => point.id === exercise.knowledge_point)
    ) {
      addIssue(
        issues,
        file,
        exercise.id,
        `knowledge_point "${exercise.knowledge_point ?? ''}" must reference a knowledge point in its concept's lesson`,
      );
    }
    if (exercise.lesson_only) {
      addIssue(issues, file, exercise.id, 'recall exercise must not be lesson_only');
    }
    if (isTemplate(exercise)) {
      addIssue(issues, file, exercise.id, 'recall exercise must not be a template');
    }
    if (references.has(exercise.id)) {
      addIssue(
        issues,
        file,
        exercise.id,
        'recall exercise must not be referenced by knowledge-point problems',
      );
    }
  }

  for (const { value: exercise, file } of data.exercises) {
    if (exercise.role === 'practice' && references.get(exercise.id) !== 1) {
      addIssue(
        issues,
        file,
        exercise.id,
        references.has(exercise.id)
          ? 'practice exercise must be referenced by exactly one knowledge point'
          : 'practice exercise is not referenced by a knowledge point',
      );
    }
    if (exercise.role === 'basics') {
      if (references.get(exercise.id) !== 1) {
        addIssue(
          issues,
          file,
          exercise.id,
          references.has(exercise.id)
            ? 'basics exercise must be referenced by exactly one knowledge point'
            : 'basics exercise is not referenced by a knowledge point',
        );
      }
      if (exercise.type === 'mc') {
        for (const option of exercise.options) {
          if (!option.feedback?.trim()) {
            addIssue(
              issues,
              file,
              exercise.id,
              `basics option "${option.id}" must include feedback`,
            );
          }
        }
      }
    }
    if (isTemplate(exercise) && exercise.role !== 'practice') {
      addIssue(issues, file, exercise.id, 'templates must have practice role');
    }
    if (isTemplate(exercise)) validateTemplate(exercise, file, issues);
  }
}

function validateTemplate(
  exercise: Extract<ContentSourceData['exercises'][number]['value'], { type: 'numeric' }>,
  file: string,
  issues: ContentIssue[],
) {
  if (!isTemplate(exercise)) return;
  const answers = new Set<number>();
  let reportedFailure = false;
  for (let seed = 0; seed < 100; seed += 1) {
    try {
      const instance = instantiateExercise(exercise, seed);
      if (instance.exercise.type !== 'numeric' || !('answer' in instance.exercise)) {
        throw new Error('instantiation did not produce a concrete numeric exercise');
      }
      if (!Number.isFinite(instance.exercise.answer)) {
        throw new Error('answer is not finite');
      }
      answers.add(instance.exercise.answer);
      if (stringValues(instance.exercise).some((text) => text.includes('{{'))) {
        throw new Error('unresolved {{ placeholder remains after instantiation; use {{=name}}');
      }
      for (const text of stringValues(instance.exercise)) {
        const adjacentSign = /[+-]\s*-\d/g;
        for (const match of text.matchAll(adjacentSign)) {
          if (match.index !== undefined && text[match.index - 1] !== '(') {
            throw new Error(`instantiated text contains adjacent signs near "${match[0]}"`);
          }
        }
      }
      for (const wrong of instance.exercise.common_wrong ?? []) {
        if (!('answer' in wrong) || typeof wrong.answer !== 'number') continue;
        const tolerance = wrong.tolerance ?? instance.exercise.tolerance;
        const threshold = Math.max(
          tolerance.abs ?? 1e-6,
          (tolerance.rel ?? 0) *
            Math.max(Math.abs(wrong.answer), Math.abs(instance.exercise.answer)),
        );
        if (Math.abs(wrong.answer - instance.exercise.answer) <= threshold) {
          throw new Error('common-wrong answer is within tolerance of the correct answer');
        }
      }
      const shownAnswer = formatTemplateNumber(instance.exercise.answer);
      const grade = gradeNumeric(instance.exercise, shownAnswer);
      if (grade.status !== 'graded' || grade.correct !== 1) {
        throw new Error(`answer shown as ${shownAnswer} is not accepted`);
      }
    } catch (error) {
      if (!reportedFailure) {
        addIssue(issues, file, exercise.id, `template seed ${seed}: ${messageOf(error)}`);
        reportedFailure = true;
      }
      break;
    }
  }
  if (!reportedFailure && answers.size < 3) {
    addIssue(
      issues,
      file,
      exercise.id,
      'template must produce at least 3 distinct answers across seeds 0–99',
    );
  }
}
