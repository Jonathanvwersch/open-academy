import type { ContentIssue, ContentSourceData } from './types.js';
import { addIssue, messageOf, stringValues } from './validate-utils.js';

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

export function validateNotationUsage(data: ContentSourceData, issues: ContentIssue[]) {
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

export function hardAncestors(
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

function snippetAround(text: string, index: number, length: number): string {
  const start = Math.max(0, index - 20);
  const end = Math.min(text.length, index + length + 20);
  const snippet = text.slice(start, end).replace(/\s+/g, ' ').trim();
  return `${start > 0 ? '…' : ''}${snippet}${end < text.length ? '…' : ''}`;
}
