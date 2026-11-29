import { parse as parseExpression } from 'mathjs';
import { gradeExpression } from '../lessons/grading/expression.js';
import { gradeNumeric } from '../lessons/grading/numeric.js';
import { isReviewPoolExercise, MIN_REVIEW_POOL } from './review-pool.js';
import { formatTemplateNumber, instantiateExercise, isTemplate } from './templates.js';
import type { ContentIssue, ContentSourceData } from './types.js';

const SVG_FENCE = /```svg([^\r\n]*)\r?\n([\s\S]*?)```/gi;
const CURRENCY_MARKERS = [
  /(?<!\$)\$(?!\$)\d+(?:,\d{3})*(?:\.\d+)?(?=\s*(?:k\b|thousand\b|million\b|usd\b|dollars?\b))/i,
  /(?<!\$)\$(?!\$)\{\{=[^{}]+\}\}(?=\s*(?:,|and\b|k\b|thousand\b|million\b|usd\b|dollars?\b))/i,
];
const SVG_COLOR_PROPERTIES = new Set([
  'color',
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
  'solid-color',
  'background-color',
]);
const LESSON_CONTEXT_PROMPT =
  /worked example|\bthe worked\b|\bin steps? \d|\bsteps? \d\b|\bthis step\b|\bin the picture\b|\bin the table\b|\bthe lesson'?s?\b|\bin the lesson\b|taught in the lesson|the car example|\bthe [\w-]+ (?:example|picture|argument|calculation)\b|\bthe example's\b/i;
const SHARED_CONTEXT_REFERENCE =
  /\b(?:in|from|according to|using) the (table|picture|example|argument|calculation)\b/gi;
function sharedContextContainsReference(context: string, item: string): boolean {
  if (item === 'table') {
    const lines = context.split(/\r?\n/);
    return lines.some((line, index) => {
      const header = lines[index - 1]?.trim();
      const separator = line.trim();
      if (!header || !separator || !header.includes('|') || !separator.includes('|')) {
        return false;
      }
      const cells = (row: string) => row.replace(/^\|/, '').replace(/\|$/, '').split('|');
      const headerCells = cells(header);
      const separatorCells = cells(separator);
      return (
        headerCells.length === separatorCells.length &&
        headerCells.every((cell) => cell.trim().length > 0) &&
        separatorCells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()))
      );
    });
  }
  if (item === 'picture') {
    return (
      /<svg\b/i.test(context) || /!\[[^\]\r\n]*\]\s*(?:\([^)\r\n]*\)|\[[^\]\r\n]+\])/.test(context)
    );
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
const PLAIN_TEXT_MATH = /[A-Za-z]_[A-Za-z0-9({]|[A-Za-z][\u2080-\u2089]|[∇θ‖]/u;
const STRING_VALUE_METADATA_KEYS = new Set([
  'id',
  'type',
  'role',
  'dimension',
  'category',
  'knowledge_point',
]);
const AVOIDED_PROSE_EXCLUDED_KEYS = new Set([
  'accept',
  'answer',
  'answer_expr',
  'answers',
  'code',
  'concept',
  'constraints',
  'exercise',
  'fast_path',
  'final',
  'params',
  'prereqs',
  'problems',
  'projects',
  'regex',
  'reflection',
  'related',
  'source',
  'sources',
  'starter',
  'tests',
  'variables',
]);

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    let value = state + 0x6d2b79f5;
    state = value;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function svgIssue(source: string): string | null {
  if (/<\s*(script|foreignObject)\b/i.test(source)) return 'forbidden element';
  if (/\bon[a-z0-9_-]*\s*=/i.test(source)) return 'event attributes are forbidden';
  if (/\b(?:xlink:)?href\s*=\s*(['"])(?!#)[\s\S]*?\1/i.test(source)) {
    return 'external references are forbidden';
  }
  if (/\bvar\s*\(|--[a-z0-9_-]+\s*:/i.test(source)) return 'CSS variables are forbidden';
  for (const [, style] of source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const [, property, color] of style.matchAll(
      /\b(fill|stroke|color|stop-color|flood-color|lighting-color|solid-color|background-color)\s*:\s*([^;}\s]+)/gi,
    )) {
      if (!/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(color)) {
        return `color "${property}" must be a hex value`;
      }
    }
  }
  const tokens =
    source.match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(?:[^>"']|"[^"]*"|'[^']*')+>|[^<]+/g) ?? [];
  if (tokens.join('') !== source) return 'malformed XML';
  if (/&(?!amp;|lt;|gt;|apos;|quot;|#\d+;|#x[\da-f]+;)/i.test(source)) {
    return 'malformed XML entity';
  }
  const stack: string[] = [];
  let rootCount = 0;
  for (const token of tokens) {
    if (!token.startsWith('<') || token.startsWith('<!--') || token.startsWith('<?')) {
      if (stack.length === 0 && token.trim()) return 'text outside root element';
      continue;
    }
    if (token.startsWith('<!')) return 'XML declarations are forbidden';
    const closing = token.match(/^<\/([A-Za-z_][\w:.-]*)\s*>$/);
    if (closing) {
      if (stack.pop() !== closing[1]) return 'mismatched closing tag';
      continue;
    }
    const opening = token.match(/^<([A-Za-z_][\w:.-]*)([\s\S]*?)(\/?)>$/);
    if (!opening) return 'malformed XML tag';
    const [, name, rawAttrs, selfClosing] = opening;
    if (stack.length === 0) {
      rootCount += 1;
      if (rootCount > 1 || name !== 'svg') return 'root element must be svg';
    }
    const attrPattern = /([A-Za-z_:][\w:.-]*)\s*=\s*(['"])(.*?)\2/g;
    const attrs = [...rawAttrs.matchAll(attrPattern)];
    const names = new Set<string>();
    for (const [, key, , value] of attrs) {
      if (names.has(key)) return 'duplicate XML attribute';
      names.add(key);
      if (/^on/i.test(key)) return 'event attributes are forbidden';
      if (/^(?:xlink:)?href$/i.test(key) && value && !value.startsWith('#')) {
        return 'external references are forbidden';
      }
      if (SVG_COLOR_PROPERTIES.has(key.toLowerCase())) {
        if (!/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(value.trim())) {
          return `color "${key}" must be a hex value`;
        }
      }
      if (key.toLowerCase() === 'style') {
        for (const declaration of value.split(';')) {
          const [property, color] = declaration.split(':').map((part) => part.trim());
          if (
            property &&
            SVG_COLOR_PROPERTIES.has(property.toLowerCase()) &&
            color &&
            !/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(color)
          ) {
            return `color "${property}" must be a hex value`;
          }
        }
      }
    }
    if (rawAttrs.replace(attrPattern, '').trim()) return 'malformed XML attribute';
    if (name === 'svg') {
      const values = new Map(attrs.map(([, key, , value]) => [key, value]));
      if (!values.get('viewBox')?.trim()) return 'root SVG needs a viewBox';
      if (!values.get('aria-label')?.trim()) return 'root SVG needs a non-empty aria-label';
    }
    if (!selfClosing) stack.push(name);
  }
  if (stack.length || rootCount !== 1) return 'unclosed or missing root element';
  return null;
}

function validateSvgText(text: string, file: string, id: string, issues: ContentIssue[]) {
  for (const match of text.matchAll(SVG_FENCE)) {
    const meta = match[1]?.trim();
    if (meta && meta !== 'academy-visual=eigen-directions') {
      addIssue(issues, file, id, `unsupported SVG visualization metadata: ${meta}`);
    }
    const error = svgIssue(match[2] ?? '');
    if (error) addIssue(issues, file, id, `invalid SVG: ${error}`);
  }
}

function validateCurrencyText(text: string, file: string, id: string, issues: ContentIssue[]) {
  if (CURRENCY_MARKERS.some((marker) => marker.test(text))) {
    addIssue(issues, file, id, 'currency prices must not use a dollar sign before a number');
  }
}

function containsPlainTextMath(value: unknown, key?: string): boolean {
  if (typeof value === 'string') {
    if (!key || !MATH_PROSE_KEYS.has(key)) return false;
    const prose = value
      .replace(/\$\$[\s\S]*?\$\$/g, '')
      .replace(/\$[^$]*\$/g, '')
      .replace(/(`+)[\s\S]*?\1/g, '');
    return PLAIN_TEXT_MATH.test(prose);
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

  const withoutMath = text.replace(/\$[^$]*\$/g, (segment) => ' '.repeat(segment.length));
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

function plainNegativeNumber(text: string): string | null {
  const withoutMathOrCode = text.replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$|(`+)[\s\S]*?\1/g, (segment) =>
    ' '.repeat(segment.length),
  );
  const match = /(?<![\w.)\]])[-\u2212]\d+(?:\.\d+)?/.exec(withoutMathOrCode);
  return match ? text.slice(match.index, match.index + match[0].length) : null;
}

function addIssue(issues: ContentIssue[], file: string, id: string, message: string) {
  issues.push({ file, id: id || '<file>', message });
}

type ExerciseDefinition = ContentSourceData['exercises'][number]['value'];

function validateExerciseRules(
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
      const plainNegative = plainNegativeNumber(option.text);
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
      const grade = gradeExpression(exercise, exercise.answer, { random: mulberry32(0x5eed1234) });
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
    LESSON_CONTEXT_PROMPT.test(prompt)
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
    validateSvgText(text, file, exercise.id, issues);
    validateCurrencyText(text, file, exercise.id, issues);
  }
}

function findCycles(data: ContentSourceData, issues: ContentIssue[]) {
  const concepts = new Map(data.concepts.map(({ value, file }) => [value.id, { value, file }]));
  const active = new Set<string>();
  const visited = new Set<string>();
  const reported = new Set<string>();
  const stack: string[] = [];

  function visit(id: string) {
    if (active.has(id)) {
      const cycleStart = stack.indexOf(id);
      const cycle = [...stack.slice(cycleStart), id];
      const key = [...new Set(cycle)].sort().join('|');
      if (!reported.has(key)) {
        reported.add(key);
        const entry = concepts.get(id);
        addIssue(
          issues,
          entry?.file ?? 'concepts',
          id,
          `hard prerequisite cycle: ${cycle.join(' -> ')}`,
        );
      }
      return;
    }
    if (visited.has(id)) {
      return;
    }
    const entry = concepts.get(id);
    if (!entry) {
      return;
    }
    active.add(id);
    stack.push(id);
    for (const prerequisite of entry.value.prereqs) {
      if (prerequisite.strength === 'hard' && concepts.has(prerequisite.id)) {
        visit(prerequisite.id);
      }
    }
    stack.pop();
    active.delete(id);
    visited.add(id);
  }

  for (const id of concepts.keys()) {
    visit(id);
  }
}

function findSupplementalPrerequisites(data: ContentSourceData, issues: ContentIssue[]) {
  const concepts = new Map(data.concepts.map(({ value, file }) => [value.id, { value, file }]));

  for (const { value: coreConcept, file } of data.concepts) {
    if (coreConcept.supplemental) continue;
    const visited = new Set<string>();
    const reported = new Set<string>();

    const visit = (conceptId: string, path: string[]) => {
      const entry = concepts.get(conceptId);
      if (!entry) return;
      if (entry.value.supplemental && !reported.has(conceptId)) {
        reported.add(conceptId);
        addIssue(
          issues,
          file,
          coreConcept.id,
          `core topic "${coreConcept.title}" (${coreConcept.id}) has supplemental hard prerequisite "${entry.value.title}" (${conceptId}) through ${[...path, conceptId].join(' -> ')}`,
        );
      }
      if (visited.has(conceptId)) return;
      visited.add(conceptId);
      for (const prerequisite of entry.value.prereqs) {
        if (prerequisite.strength === 'hard') {
          visit(prerequisite.id, [...path, conceptId]);
        }
      }
    };

    for (const prerequisite of coreConcept.prereqs) {
      if (prerequisite.strength === 'hard') {
        visit(prerequisite.id, [coreConcept.id]);
      }
    }
  }
}

export function validateContent(data: ContentSourceData): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const concepts = new Map(data.concepts.map(({ value, file }) => [value.id, { value, file }]));
  const exercises = new Map<
    string,
    { concept: string; file: string; value: (typeof data.exercises)[number]['value'] }
  >();
  const projects = new Map(data.projects.map(({ value, file }) => [value.id, { value, file }]));
  const seenPaperIds = new Set<string>();
  const domains = new Set(data.curriculum?.value.domains.map((domain) => domain.id) ?? []);
  const seenGoals = new Set<string>();
  const seenProjects = new Set<string>();
  const seenExercises = new Set<string>();
  const seenConcepts = new Set<string>();
  const sourceIds = new Set<string>();

  for (const source of data.sourceIndex?.value.sources ?? []) {
    if (sourceIds.has(source.id)) {
      addIssue(
        issues,
        data.sourceIndex?.file ?? 'sources/index.yaml',
        source.id,
        'duplicate source id',
      );
    }
    sourceIds.add(source.id);
  }

  for (const { value, file } of data.concepts) {
    if (seenConcepts.has(value.id)) {
      addIssue(issues, file, value.id, 'duplicate concept id');
    }
    seenConcepts.add(value.id);
    if (domains.size > 0 && !domains.has(valueDomain(value, data))) {
      addIssue(issues, file, value.id, `unknown domain "${valueDomain(value, data)}"`);
    }
  }

  for (const { value, domain, file } of data.concepts) {
    for (const prerequisite of value.prereqs) {
      if (!concepts.has(prerequisite.id)) {
        addIssue(
          issues,
          data.concepts.find((entry) => entry.value.id === value.id)?.file ?? 'concepts',
          value.id,
          `missing prerequisite "${prerequisite.id}"`,
        );
      }
    }
    for (const confusedId of value.confused_with ?? []) {
      if (confusedId === value.id) {
        addIssue(issues, file, value.id, 'concept cannot be confused with itself');
      } else if (!concepts.has(confusedId)) {
        addIssue(issues, file, value.id, `unknown confused-with concept "${confusedId}"`);
      }
    }
    for (const relatedId of value.related) {
      if (!concepts.has(relatedId)) {
        addIssue(
          issues,
          data.concepts.find((entry) => entry.value.id === value.id)?.file ?? 'concepts',
          value.id,
          `unknown related concept "${relatedId}"`,
        );
      }
    }
    for (const projectId of value.projects) {
      if (!projects.has(projectId)) {
        addIssue(
          issues,
          data.concepts.find((entry) => entry.value.id === value.id)?.file ?? 'concepts',
          value.id,
          `unknown project "${projectId}"`,
        );
      }
    }
    if (domains.size > 0 && !domains.has(domain)) {
      addIssue(
        issues,
        data.concepts.find((entry) => entry.value.id === value.id)?.file ?? 'concepts',
        value.id,
        `domain "${domain}" is missing from the curriculum`,
      );
    }
  }

  for (const { value, concept, file } of data.exercises) {
    if (!concepts.has(concept)) {
      addIssue(issues, file, value.id, `unknown concept "${concept}"`);
    }
    if (seenExercises.has(value.id)) {
      addIssue(issues, file, value.id, 'duplicate exercise id');
    }
    seenExercises.add(value.id);
    exercises.set(value.id, { concept, file, value });
    validateExerciseRules(value, file, issues);
  }

  const seenMultisteps = new Set<string>();
  const coursesById = new Map(data.courses.map(({ value }) => [value.id, value]));
  for (const { value, file } of data.multisteps ?? []) {
    if (seenMultisteps.has(value.id)) {
      addIssue(issues, file, value.id, 'duplicate multistep id');
    }
    seenMultisteps.add(value.id);
    const course = coursesById.get(value.course);
    if (!course) addIssue(issues, file, value.id, `unknown course "${value.course}"`);
    const outlineConcepts = new Set(course?.units.flatMap((unit) => unit.concepts) ?? []);
    const partConcepts = new Set<string>();
    for (const { concept: conceptId, exercise } of value.parts) {
      partConcepts.add(conceptId);
      const concept = concepts.get(conceptId);
      if (!concept) {
        addIssue(issues, file, exercise.id, `unknown concept "${conceptId}"`);
      } else if (course && !outlineConcepts.has(conceptId)) {
        addIssue(
          issues,
          file,
          exercise.id,
          `concept "${conceptId}" is not in course outline "${value.course}"`,
        );
      }
      if (concept && !concept.value.dimensions.includes(exercise.dimension)) {
        addIssue(
          issues,
          file,
          exercise.id,
          `dimension "${exercise.dimension}" is not supported by concept "${conceptId}"`,
        );
      }
      if (seenExercises.has(exercise.id)) {
        addIssue(issues, file, exercise.id, 'duplicate exercise id');
      }
      seenExercises.add(exercise.id);
      validateExerciseRules(exercise, file, issues, { sharedContext: value.context });
      if (isTemplate(exercise)) {
        addIssue(issues, file, exercise.id, 'multistep part exercise must not be a template');
      }
      if (exercise.type === 'explain') {
        addIssue(issues, file, exercise.id, 'multistep part exercise must not be type explain');
      }
    }
    if (partConcepts.size < 2) {
      addIssue(issues, file, value.id, 'multistep must have at least 2 distinct concepts');
    }
    for (const text of [value.title, value.context]) {
      validateSvgText(text, file, value.id, issues);
      validateCurrencyText(text, file, value.id, issues);
    }
  }

  for (const { value, file } of data.projects) {
    if (seenProjects.has(value.id)) {
      addIssue(issues, file, value.id, 'duplicate project id');
    }
    seenProjects.add(value.id);
    for (const prerequisiteId of value.prereqs) {
      if (!concepts.has(prerequisiteId)) {
        addIssue(issues, file, value.id, `unknown prerequisite concept "${prerequisiteId}"`);
      }
    }
    for (const test of value.tests) {
      for (const conceptId of test.concepts) {
        if (!concepts.has(conceptId)) {
          addIssue(
            issues,
            file,
            value.id,
            `test "${test.id}" references unknown concept "${conceptId}"`,
          );
        }
      }
    }
    for (const exerciseId of value.reflection) {
      if (!exercises.has(exerciseId)) {
        addIssue(issues, file, value.id, `reflection references unknown exercise "${exerciseId}"`);
      }
    }
  }

  const questionKinds = ['claim', 'method', 'evidence', 'limitations'];
  for (const { value, file } of data.papers) {
    if (seenPaperIds.has(value.id)) addIssue(issues, file, value.id, 'duplicate paper id');
    seenPaperIds.add(value.id);
    for (const conceptId of value.concepts) {
      if (!concepts.has(conceptId)) {
        addIssue(issues, file, value.id, `unknown concept "${conceptId}"`);
      }
    }
    const questionIds = new Set<string>();
    const kinds = new Map<string, number>();
    for (const question of value.questions) {
      if (questionIds.has(question.id)) {
        addIssue(issues, file, value.id, `duplicate question id "${question.id}"`);
      }
      questionIds.add(question.id);
      kinds.set(question.kind, (kinds.get(question.kind) ?? 0) + 1);
    }
    for (const kind of questionKinds) {
      if (kinds.get(kind) !== 1) {
        addIssue(issues, file, value.id, `paper must have exactly one "${kind}" question`);
      }
    }
    const rubricIds = new Set<string>();
    for (const criterion of value.summary.rubric) {
      if (rubricIds.has(criterion.id)) {
        addIssue(issues, file, value.id, `duplicate summary rubric id "${criterion.id}"`);
      }
      rubricIds.add(criterion.id);
    }
    if ('url' in value.source) {
      const url = new URL(value.source.url);
      if (
        url.protocol !== 'https:' ||
        ![
          'arxiv.org',
          'homes.cs.washington.edu',
          'proceedings.neurips.cc',
          'people.math.harvard.edu',
        ].includes(url.hostname) ||
        !url.pathname.toLowerCase().endsWith('.pdf')
      ) {
        addIssue(
          issues,
          file,
          value.id,
          'paper URL must be an HTTPS PDF on arxiv.org, homes.cs.washington.edu, proceedings.neurips.cc or people.math.harvard.edu',
        );
      }
    }
    for (const text of [
      value.title,
      value.authors,
      value.why_this_week,
      value.how_to_read,
      ...value.questions.map((question) => question.prompt),
      value.summary.prompt,
      value.summary.exemplar,
      ...value.summary.rubric.map((criterion) => criterion.criterion),
    ]) {
      validateSvgText(text, file, value.id, issues);
      validateCurrencyText(text, file, value.id, issues);
    }
  }

  const lessonsByConcept = new Map<
    string,
    { file: string; value: (typeof data.lessons)[number]['value'] }
  >();
  for (const { value, file } of data.lessons) {
    if (!value.knowledge_points) {
      addIssue(issues, file, value.concept, 'authored lessons must use knowledge_points');
    }
    if (
      data.curriculum?.value.grounded &&
      concepts.get(value.concept)?.value.status === 'authored' &&
      (value.sources?.length ?? 0) === 0
    ) {
      addIssue(
        issues,
        file,
        value.concept,
        'grounded curriculum requires at least one source citation in the "sources" field',
      );
    }
    for (const citation of value.sources ?? []) {
      if (!sourceIds.has(citation.source)) {
        addIssue(issues, file, value.concept, `lesson cites unknown source "${citation.source}"`);
      }
    }
    for (const text of new Set(stringValues(value))) {
      validateSvgText(text, file, value.concept, issues);
      validateCurrencyText(text, file, value.concept, issues);
    }
    if (lessonsByConcept.has(value.concept)) {
      addIssue(issues, file, value.concept, 'duplicate lesson for concept');
    }
    lessonsByConcept.set(value.concept, { file, value });
    if (value.blocks[0]?.kind !== 'objective') {
      addIssue(issues, file, value.concept, 'lesson must start with an objective block');
    }
    if (value.blocks[value.blocks.length - 1]?.kind !== 'summary') {
      addIssue(issues, file, value.concept, 'lesson must end with a summary block');
    }
    if (!concepts.has(value.concept)) {
      addIssue(issues, file, value.concept, 'lesson references an unknown concept');
    }
    for (const block of value.blocks) {
      if (block.kind === 'check' || block.kind === 'faded') {
        const exercise = exercises.get(block.exercise);
        if (!exercise) {
          addIssue(
            issues,
            file,
            value.concept,
            `${block.kind} block references missing exercise "${block.exercise}"`,
          );
        } else if (exercise.concept !== value.concept) {
          addIssue(
            issues,
            file,
            value.concept,
            `${block.kind} block exercise "${block.exercise}" belongs to "${exercise.concept}"`,
          );
        }
      }
    }
  }

  for (const { value: lesson, file } of data.lessons) {
    const conceptExercises = data.exercises.filter((entry) => entry.concept === lesson.concept);
    const dimensions = new Set(conceptExercises.map((entry) => entry.value.dimension));
    for (const dimension of dimensions) {
      const hasReviewableExercise = conceptExercises.some(
        (entry) =>
          entry.value.dimension === dimension &&
          (isReviewPoolExercise(entry.value) ||
            (entry.value.role === 'recall' &&
              !entry.value.lesson_only &&
              !isTemplate(entry.value))),
      );
      if (!hasReviewableExercise) {
        addIssue(
          issues,
          file,
          lesson.concept,
          `dimension "${dimension}" has exercises but no non-template review-compatible exercise`,
        );
      }
    }
  }

  for (const { value, file } of data.concepts) {
    if (value.status === 'authored') {
      if (!lessonsByConcept.has(value.id)) {
        addIssue(issues, file, value.id, 'authored concept is missing its lesson');
      }
      const conceptExercises = data.exercises.filter((entry) => entry.concept === value.id);
      for (const dimension of value.dimensions) {
        const count = conceptExercises.filter(
          (entry) => entry.value.dimension === dimension && isReviewPoolExercise(entry.value),
        ).length;
        if (count < MIN_REVIEW_POOL) {
          addIssue(
            issues,
            file,
            value.id,
            `dimension "${dimension}" has ${count} review questions; reviews need at least ${MIN_REVIEW_POOL} (role review, core, practice, transfer or basics; not lesson_only; not a template)`,
          );
        }
      }
      if (conceptExercises.length < 3) {
        addIssue(
          issues,
          file,
          value.id,
          `authored concept has ${conceptExercises.length} exercises; at least 3 are required`,
        );
      }
      if (
        !conceptExercises.some(
          (entry) => entry.value.role === 'core' || entry.value.role === 'review',
        )
      ) {
        addIssue(issues, file, value.id, 'authored concept has no review-eligible exercise');
      }
    } else {
      if (lessonsByConcept.has(value.id)) {
        addIssue(
          issues,
          lessonsByConcept.get(value.id)?.file ?? 'lessons',
          value.id,
          'stub concept must not have a lesson',
        );
      }
      for (const exercise of data.exercises.filter((entry) => entry.concept === value.id)) {
        if (exercise.value.role !== 'diagnostic') {
          addIssue(
            issues,
            exercise.file,
            exercise.value.id,
            'stub concepts may only have diagnostic exercises',
          );
        }
      }
    }
  }

  if (data.curriculum) {
    const curriculum = data.curriculum.value;
    for (const goal of curriculum.goals) {
      if (seenGoals.has(goal.id)) {
        addIssue(issues, data.curriculum.file, goal.id, 'duplicate goal id');
      }
      seenGoals.add(goal.id);
      for (const conceptId of goal.concepts) {
        if (!concepts.has(conceptId)) {
          addIssue(
            issues,
            data.curriculum.file,
            goal.id,
            `references unknown concept "${conceptId}"`,
          );
        }
      }
    }
    validateCourses(data, issues, concepts, projects);
  }

  validateEncompassings(data, issues);
  validateKnowledgePointContent(data, issues);
  validateNotationUsage(data, issues);
  findSupplementalPrerequisites(data, issues);
  findCycles(data, issues);
  return issues;
}

function validateCourses(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, { value: ContentSourceData['concepts'][number]['value']; file: string }>,
  projects: Map<string, { value: ContentSourceData['projects'][number]['value']; file: string }>,
) {
  const curriculum = data.curriculum?.value;
  if (!curriculum) return;
  const subjectsConfigured = curriculum.subjects !== undefined;
  const subjects = new Map((curriculum.subjects ?? []).map((subject) => [subject.id, subject]));

  const courseFiles = new Map<
    string,
    { value: ContentSourceData['courses'][number]['value']; file: string }
  >();
  for (const course of data.courses) {
    if (courseFiles.has(course.value.id)) {
      addIssue(issues, course.file, course.value.id, 'duplicate course id');
    } else {
      courseFiles.set(course.value.id, course);
    }
  }

  const listedCourses = new Set<string>();
  for (const courseId of curriculum.courses) {
    if (listedCourses.has(courseId)) {
      addIssue(
        issues,
        data.curriculum?.file ?? 'curriculum.yaml',
        courseId,
        'duplicate course in curriculum',
      );
    }
    listedCourses.add(courseId);
    if (!courseFiles.has(courseId)) {
      addIssue(
        issues,
        data.curriculum?.file ?? 'curriculum.yaml',
        courseId,
        'course is listed but has no course file',
      );
    }
  }
  for (const course of data.courses) {
    if (!listedCourses.has(course.value.id)) {
      addIssue(issues, course.file, course.value.id, 'course id is not listed in curriculum');
    }
    if (subjectsConfigured && !course.value.subject) {
      addIssue(issues, course.file, course.value.id, 'course must name a curriculum subject');
    } else if (subjectsConfigured && !subjects.has(course.value.subject ?? '')) {
      addIssue(
        issues,
        course.file,
        course.value.id,
        `course references unknown subject "${course.value.subject}"`,
      );
    } else if (!subjectsConfigured && course.value.subject) {
      addIssue(issues, course.file, course.value.id, 'course subject requires curriculum.subjects');
    }
  }
  if (
    !courseFiles.has(curriculum.default_course) ||
    !listedCourses.has(curriculum.default_course)
  ) {
    addIssue(
      issues,
      data.curriculum?.file ?? 'curriculum.yaml',
      curriculum.default_course,
      'default_course is not a listed course',
    );
  }

  const outlinedConcepts = new Set<string>();
  const assignedProjects = new Set<string>();
  const assignedPapers = new Set<string>();
  for (const course of data.courses) {
    const positions = new Map<string, [number, number]>();
    course.value.units.forEach((unit, unitIndex) => {
      unit.concepts.forEach((conceptId, topicIndex) => {
        if (!concepts.has(conceptId)) {
          addIssue(
            issues,
            course.file,
            course.value.id,
            `unit ${unitIndex + 1} references unknown concept "${conceptId}"`,
          );
        }
        if (positions.has(conceptId)) {
          addIssue(
            issues,
            course.file,
            course.value.id,
            `concept "${conceptId}" appears more than once in this course`,
          );
        } else {
          positions.set(conceptId, [unitIndex, topicIndex]);
        }
        outlinedConcepts.add(conceptId);
      });
      if (unit.project) {
        if (!projects.has(unit.project)) {
          addIssue(
            issues,
            course.file,
            course.value.id,
            `unit ${unitIndex + 1} references unknown project "${unit.project}"`,
          );
        }
        assignedProjects.add(unit.project);
      }
      for (const paperId of unit.papers ?? []) {
        if (!data.papers.some(({ value }) => value.id === paperId)) {
          addIssue(
            issues,
            course.file,
            course.value.id,
            `unit ${unitIndex + 1} references unknown paper "${paperId}"`,
          );
        }
        assignedPapers.add(paperId);
      }
    });
    for (const conceptId of positions.keys()) {
      const concept = concepts.get(conceptId);
      const conceptPosition = positions.get(conceptId);
      if (!concept || !conceptPosition) continue;
      for (const prerequisite of concept.value.prereqs) {
        if (prerequisite.strength !== 'hard') continue;
        const prerequisitePosition = positions.get(prerequisite.id);
        if (
          prerequisitePosition &&
          (prerequisitePosition[0] > conceptPosition[0] ||
            (prerequisitePosition[0] === conceptPosition[0] &&
              prerequisitePosition[1] > conceptPosition[1]))
        ) {
          addIssue(
            issues,
            course.file,
            conceptId,
            `hard prerequisite "${prerequisite.id}" appears later in course outline`,
          );
        }
      }
    }
  }

  for (const { value, file } of data.concepts) {
    if (!outlinedConcepts.has(value.id)) {
      addIssue(issues, file, value.id, 'concept is not listed in any course');
    }
  }
  for (const { value, file } of data.projects) {
    if (!assignedProjects.has(value.id))
      addIssue(issues, file, value.id, 'project is not assigned to a course unit');
  }
  for (const { value, file } of data.papers) {
    if (!assignedPapers.has(value.id))
      addIssue(issues, file, value.id, 'paper is not assigned to a course unit');
  }
}

function validateEncompassings(data: ContentSourceData, issues: ContentIssue[]) {
  const concepts = new Map(data.concepts.map((entry) => [entry.value.id, entry]));
  for (const { value, file } of data.concepts) {
    const ancestors = hardAncestors(value.id, concepts);
    const seen = new Set<string>();
    for (const encompassing of value.encompassings ?? []) {
      if (seen.has(encompassing.id)) {
        addIssue(issues, file, value.id, `duplicate encompassing id "${encompassing.id}"`);
      }
      seen.add(encompassing.id);
      if (!concepts.has(encompassing.id)) {
        addIssue(
          issues,
          file,
          value.id,
          `encompassing concept "${encompassing.id}" does not exist`,
        );
      } else if (!ancestors.has(encompassing.id)) {
        addIssue(
          issues,
          file,
          value.id,
          `encompassing "${encompassing.id}" is not a transitive hard ancestor of "${value.id}"`,
        );
      }
    }
  }
}

function validateKnowledgePointContent(data: ContentSourceData, issues: ContentIssue[]) {
  const exercises = new Map(data.exercises.map((entry) => [entry.value.id, entry]));
  const concepts = new Map(data.concepts.map(({ value }) => [value.id, value]));
  const lessonsByConcept = new Map(
    data.lessons.map(({ value, file }) => [value.concept, { value, file }]),
  );
  const authoredLessons = new Set(data.lessons.map(({ value }) => value.concept));
  const knowledgePointIds = new Set<string>();
  const references = new Map<string, number>();
  const hardAncestorsFor = (conceptId: string) => {
    const ancestors = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      for (const prerequisite of concepts.get(id)?.prereqs ?? []) {
        if (prerequisite.strength !== 'hard') continue;
        ancestors.add(prerequisite.id);
        visit(prerequisite.id);
      }
    };
    visit(conceptId);
    return ancestors;
  };

  for (const { value: lesson, file } of data.lessons) {
    if (lesson.knowledge_points) {
      const hardAncestors = hardAncestorsFor(lesson.concept);
      for (const point of lesson.knowledge_points) {
        for (const prerequisiteId of point.key_prereqs ?? []) {
          if (!concepts.has(prerequisiteId)) {
            addIssue(issues, file, point.id, `key prerequisite "${prerequisiteId}" does not exist`);
          } else if (!hardAncestors.has(prerequisiteId)) {
            addIssue(
              issues,
              file,
              point.id,
              `key prerequisite "${prerequisiteId}" is not a transitive hard ancestor of "${lesson.concept}"`,
            );
          }
        }
      }
      if (lesson.recap) {
        const prerequisites = concepts.get(lesson.concept)?.prereqs ?? [];
        const prerequisiteIds = new Set(prerequisites.map(({ id }) => id));
        const recapConcepts = new Set<string>();
        for (const recap of lesson.recap) {
          if (!prerequisiteIds.has(recap.concept)) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap concept "${recap.concept}" is not a prerequisite`,
            );
          }
          if (!authoredLessons.has(recap.concept)) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap concept "${recap.concept}" has no authored lesson`,
            );
          }
          if (recapConcepts.has(recap.concept)) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap concept "${recap.concept}" is listed more than once`,
            );
          }
          recapConcepts.add(recap.concept);
          const recapWords = countKnowledgePointWords(recap.text);
          if (recapWords > 40) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap for concept "${recap.concept}" has ${recapWords} words; maximum is 40`,
            );
          }
        }
        for (const prerequisite of prerequisites) {
          if (authoredLessons.has(prerequisite.id) && !recapConcepts.has(prerequisite.id)) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap for prerequisite "${prerequisite.id}" is missing`,
            );
          }
        }
      }
      const openingWords = countKnowledgePointWords(lesson.where_this_fits ?? '');
      if (openingWords < 30 || openingWords > 130) {
        addIssue(
          issues,
          file,
          lesson.concept,
          `lesson where_this_fits has ${openingWords} words; expected 30–130`,
        );
      }
      if (
        !(lesson.summary ?? '')
          .split(/\r?\n/)
          .some((line) => line.trimStart().startsWith('**Next:**'))
      ) {
        addIssue(
          issues,
          file,
          lesson.concept,
          'lesson summary must contain a line starting with "**Next:**"',
        );
      }
      const final = exercises.get(lesson.final ?? '');
      if (!final) {
        addIssue(issues, file, lesson.concept, `final exercise "${lesson.final}" does not exist`);
      } else {
        if (final.concept !== lesson.concept)
          addIssue(
            issues,
            file,
            lesson.concept,
            'final exercise must belong to the lesson concept',
          );
        if (final.value.type !== 'explain')
          addIssue(issues, file, lesson.concept, 'final exercise must be type explain');
        if (final.value.role !== 'core')
          addIssue(issues, file, lesson.concept, 'final exercise must have core role');
        if (final.value.role === 'basics')
          addIssue(issues, file, lesson.concept, 'basics exercise cannot be a lesson final');
      }
      if (lesson.knowledge_points.some((point) => point.problems.includes(lesson.final ?? ''))) {
        addIssue(
          issues,
          file,
          lesson.concept,
          'final exercise must not be listed in knowledge-point problems',
        );
      }
    }
    if (
      lesson.knowledge_points &&
      (lesson.knowledge_points.length < 1 || lesson.knowledge_points.length > 4)
    ) {
      addIssue(
        issues,
        file,
        lesson.concept,
        'knowledge-point lessons must have 1–4 knowledge points',
      );
    }
    for (const point of lesson.knowledge_points ?? []) {
      if (knowledgePointIds.has(point.id)) {
        addIssue(issues, file, point.id, 'duplicate knowledge-point id');
      }
      knowledgePointIds.add(point.id);
      if (!point.title.trim())
        addIssue(issues, file, point.id, 'knowledge-point title must not be empty');
      if (point.title.includes('$'))
        addIssue(issues, file, point.id, 'knowledge-point title must not contain "$"');
      if (!point.explain.trim())
        addIssue(issues, file, point.id, 'knowledge-point explain must not be empty');
      const explanationWords = countKnowledgePointWords(point.explain);
      if (explanationWords > 380) {
        addIssue(
          issues,
          file,
          point.id,
          `knowledge-point explain has ${explanationWords} words; maximum is 380`,
        );
      }
      if (!point.worked.trim())
        addIssue(issues, file, point.id, 'knowledge-point worked must not be empty');
      if (point.problems.length < 3) {
        addIssue(issues, file, point.id, 'knowledge point must reference at least 3 problems');
      }
      if (
        !point.problems.some((problemId) => exercises.get(problemId)?.value.lesson_only === true)
      ) {
        addIssue(
          issues,
          file,
          point.id,
          `knowledge point "${point.id}" has no lesson_only self-explanation question about its worked example`,
        );
      }
      const firstProblemId = point.problems[0];
      const firstProblem = firstProblemId ? exercises.get(firstProblemId) : undefined;
      if (firstProblem?.value.role !== 'basics') {
        addIssue(issues, file, point.id, 'knowledge point first problem must have basics role');
      } else if (
        firstProblem.value.type !== 'mc' ||
        firstProblem.value.dimension !== 'conceptual'
      ) {
        addIssue(
          issues,
          file,
          point.id,
          'knowledge point first problem must be a conceptual multiple-choice basics exercise',
        );
      }
      const fixedProblems = point.problems.filter((problemId) => {
        const problem = exercises.get(problemId)?.value;
        return problem !== undefined && !isTemplate(problem);
      });
      const hasTemplate = point.problems.some((problemId) => {
        const problem = exercises.get(problemId)?.value;
        return problem !== undefined && isTemplate(problem);
      });
      if (fixedProblems.length < 1) {
        addIssue(issues, file, point.id, 'knowledge point must include at least 1 fixed problem');
      }
      if (fixedProblems.length < 3 && !hasTemplate) {
        addIssue(
          issues,
          file,
          point.id,
          'knowledge point needs 3 fixed problems or at least 1 template',
        );
      }
      const listed = new Set<string>();
      for (const problemId of point.problems) {
        if (references.has(problemId)) {
          addIssue(
            issues,
            file,
            point.id,
            `problem "${problemId}" is listed more than once across knowledge points`,
          );
        }
        references.set(problemId, (references.get(problemId) ?? 0) + 1);
        if (listed.has(problemId)) {
          addIssue(issues, file, point.id, `problem "${problemId}" is listed more than once`);
        }
        listed.add(problemId);
        const problem = exercises.get(problemId);
        if (!problem) {
          addIssue(issues, file, point.id, `references missing problem "${problemId}"`);
          continue;
        }
        if (problem.concept !== lesson.concept) {
          addIssue(
            issues,
            file,
            point.id,
            `problem "${problemId}" belongs to "${problem.concept}"`,
          );
        }
        if (problem.value.type === 'explain') {
          addIssue(
            issues,
            file,
            point.id,
            `knowledge-point problem ${problemId} is type explain; only the lesson final may be explain`,
          );
        }
        if (
          problem.value.role !== 'practice' &&
          problem.value.role !== 'check' &&
          !(problemId === firstProblemId && problem.value.role === 'basics')
        ) {
          addIssue(
            issues,
            file,
            point.id,
            `problem "${problemId}" must have practice or check role`,
          );
        }
      }
    }
  }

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
    if (
      data.lessons.some((entry) =>
        entry.value.knowledge_points?.some((point) => point.problems.includes(exercise.id)),
      )
    ) {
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

function countKnowledgePointWords(text: string): number {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, ' math ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function validateNotationUsage(data: ContentSourceData, issues: ContentIssue[]) {
  const notation = data.notation;
  if (!notation) return;
  const concepts = new Map(data.concepts.map(({ value, file }) => [value.id, { value, file }]));
  const lessons = new Map(data.lessons.map(({ value, file }) => [value.concept, { value, file }]));
  const lessonTexts = new Map(
    data.lessons.map(({ value }) => [
      value.concept,
      [
        ...value.blocks.map((block) => ('md' in block ? (block.md ?? '') : '')),
        ...(value.knowledge_points ?? []).flatMap((point) => [
          point.title,
          point.explain,
          point.worked,
        ]),
      ].join('\n'),
    ]),
  );
  const exercisesByConcept = new Map<string, typeof data.exercises>();
  for (const exercise of data.exercises) {
    const owned = exercisesByConcept.get(exercise.concept) ?? [];
    owned.push(exercise);
    exercisesByConcept.set(exercise.concept, owned);
  }
  const searchableText = new Map(
    data.concepts.map(({ value: concept, file }) => {
      const lesson = lessons.get(concept.id);
      const entries: Array<{ file: string; id: string; text: string }> = [];
      for (const block of lesson?.value.blocks ?? []) {
        if ('md' in block && block.md) {
          entries.push({ file: lesson?.file ?? file, id: concept.id, text: block.md });
        }
      }
      for (const point of lesson?.value.knowledge_points ?? []) {
        for (const text of [point.title, point.explain, point.worked]) {
          entries.push({ file: lesson?.file ?? file, id: point.id, text });
        }
      }
      for (const exercise of exercisesByConcept.get(concept.id) ?? []) {
        for (const text of stringValues(exercise.value)) {
          entries.push({
            file: exercise.file,
            id: exercise.value.id,
            text: text.replace(/\{\{=.*?\}\}/g, ''),
          });
        }
      }
      return [concept.id, entries] as const;
    }),
  );
  const conceptPaths = new Map(
    data.concepts.map(({ value: concept }) => {
      const hardPath = new Set([concept.id, ...hardAncestors(concept.id, concepts)]);
      const softPrerequisites = new Set(
        [...hardPath].flatMap((id) =>
          (concepts.get(id)?.value.prereqs ?? [])
            .filter(({ strength }) => strength === 'soft')
            .map(({ id: prerequisiteId }) => prerequisiteId),
        ),
      );
      return [concept.id, { hardPath, softPrerequisites }] as const;
    }),
  );
  const seenTerms = new Set<string>();

  for (const term of notation.value.terms) {
    if (seenTerms.has(term.id)) {
      addIssue(issues, notation.file, term.id, 'duplicate notation term id');
    }
    seenTerms.add(term.id);

    const patterns: Array<{ source: string; regex: RegExp }> = [];
    for (const source of term.match) {
      try {
        patterns.push({ source, regex: new RegExp(source, 'i') });
      } catch (error) {
        addIssue(
          issues,
          notation.file,
          term.id,
          `invalid match regex "${source}": ${messageOf(error)}`,
        );
      }
    }

    const introducedBy = new Set(term.introduced_by);
    for (const conceptId of introducedBy) {
      const concept = concepts.get(conceptId);
      if (!concept) {
        addIssue(
          issues,
          notation.file,
          term.id,
          `introducer references unknown concept "${conceptId}"`,
        );
        continue;
      }
      const lesson = lessons.get(conceptId);
      if (concept.value.status === 'authored' && lesson) {
        const lessonText = lessonTexts.get(conceptId) ?? '';
        const teachesTerm = patterns.some(({ regex }) => regex.test(lessonText));
        if (!teachesTerm) {
          addIssue(
            issues,
            lesson.file,
            conceptId,
            `introducing lesson does not teach ${term.label}`,
          );
        }
      }
    }

    for (const { value: concept } of data.concepts) {
      const path = conceptPaths.get(concept.id);
      if (!path || [...introducedBy].some((id) => path.hardPath.has(id))) continue;
      const softPrerequisites = path.softPrerequisites;
      const softIntroducer = term.introduced_by.find((id) => softPrerequisites.has(id));
      const ownedText = searchableText.get(concept.id) ?? [];
      let match: ((typeof ownedText)[number] & { found: RegExpExecArray }) | undefined;
      for (const entry of ownedText) {
        for (const { regex } of patterns) {
          const found = regex.exec(entry.text);
          if (found?.index !== undefined) {
            match = { ...entry, found };
            break;
          }
        }
        if (match) break;
      }
      if (match?.found.index !== undefined) {
        const snippet = snippetAround(match.text, match.found.index, match.found[0].length);
        const message =
          term.introduced_by.length === 0
            ? `uses ${term.label}, but no topic teaches it yet; near "${snippet}". Add the topic that teaches it to introduced_by in notation.yaml`
            : softIntroducer
              ? `uses ${term.label}, which ${softIntroducer} teaches, but ${softIntroducer} is only a soft prerequisite; near "${snippet}". Make it a hard prerequisite`
              : `uses ${term.label} but none of ${term.introduced_by.join(', ')} is a hard prerequisite; near "${snippet}". Add one of them as a prerequisite`;
        addIssue(issues, match.file, match.id, message);
      }
    }
  }

  validateAvoidedProse(data, notation.file, issues);
}

function validateAvoidedProse(
  data: ContentSourceData,
  notationFile: string,
  issues: ContentIssue[],
) {
  const prose = [
    ...data.lessons.flatMap(({ value, file }) =>
      stringValues(value, AVOIDED_PROSE_EXCLUDED_KEYS).map((text) => ({
        file,
        id: value.concept,
        text,
      })),
    ),
    ...data.exercises.flatMap(({ value, file }) =>
      stringValues(value, AVOIDED_PROSE_EXCLUDED_KEYS).map((text) => ({
        file,
        id: value.id,
        text,
      })),
    ),
    ...data.projects.flatMap(({ value, file }) =>
      stringValues(value, AVOIDED_PROSE_EXCLUDED_KEYS).map((text) => ({
        file,
        id: value.id,
        text,
      })),
    ),
  ];

  for (const rule of data.notation?.value.avoid ?? []) {
    let pattern: RegExp;
    try {
      pattern = new RegExp(rule.pattern, 'g');
    } catch (error) {
      addIssue(
        issues,
        notationFile,
        '<file>',
        `invalid avoid regex "${rule.pattern}": ${messageOf(error)}`,
      );
      continue;
    }
    for (const entry of prose) {
      const text = entry.text
        .replace(/\{\{=\s*[^}]+?\s*\}\}/g, ' ')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/~~~[\s\S]*?~~~/g, ' ')
        .replace(/(`+)[\s\S]*?\1/g, ' ');
      for (const match of text.matchAll(pattern)) {
        addIssue(issues, entry.file, entry.id, `"${match[0]}": ${rule.use}`);
      }
    }
  }
}

function hardAncestors(
  id: string,
  concepts: Map<string, { value: ContentSourceData['concepts'][number]['value']; file: string }>,
): Set<string> {
  const ancestors = new Set<string>();
  const visit = (conceptId: string) => {
    const concept = concepts.get(conceptId);
    for (const prerequisite of concept?.value.prereqs ?? []) {
      if (prerequisite.strength !== 'hard' || ancestors.has(prerequisite.id)) continue;
      ancestors.add(prerequisite.id);
      visit(prerequisite.id);
    }
  };
  visit(id);
  return ancestors;
}

function stringValues(value: unknown, excludedKeys: ReadonlySet<string> = new Set()): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap((entry) => stringValues(entry, excludedKeys));
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value)
      .filter(([key]) => !STRING_VALUE_METADATA_KEYS.has(key) && !excludedKeys.has(key))
      .flatMap(([, child]) => stringValues(child, excludedKeys));
  }
  return [];
}

function snippetAround(text: string, index: number, length: number): string {
  const start = Math.max(0, index - 20);
  const end = Math.min(text.length, index + length + 20);
  const snippet = text.slice(start, end).replace(/\s+/g, ' ').trim();
  return `${start > 0 ? '…' : ''}${snippet}${end < text.length ? '…' : ''}`;
}

function valueDomain(concept: { id: string }, data: ContentSourceData): string {
  return data.concepts.find((entry) => entry.value.id === concept.id)?.domain ?? '<unknown>';
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
