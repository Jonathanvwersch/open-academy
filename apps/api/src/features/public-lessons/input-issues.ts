import type { z } from 'zod';

// Only show schema field names and array indexes. Record keys can contain user data.
export function inputCorrections(error: z.ZodError, contract: z.core.JSONSchema.JSONSchema) {
  const fields = new Set<string>();
  function collect(node: unknown) {
    if (!node || typeof node !== 'object') return;
    if ('properties' in node && node.properties)
      for (const key of Object.keys(node.properties)) fields.add(key);
    for (const child of Object.values(node)) collect(child);
  }
  collect(contract);
  const corrections = error.issues.map((issue) => {
    const path = issue.path
      .map((key) => (typeof key === 'number' || fields.has(String(key)) ? key : 'entry'))
      .join('.');
    const field = path || 'input';
    const limit = limitIssueText(issue, path);
    if (limit) return limit;
    if (issue.code === 'unrecognized_keys') return `Remove extra fields from ${field}.`;
    if (issue.code === 'invalid_type') return `Use the ${issue.expected} type for ${field}.`;
    if (issue.code === 'invalid_format') {
      if (issue.format === 'uuid') return `Use a valid UUID for ${field}.`;
      if (issue.message.includes('kebab-case')) return `Use lowercase kebab-case for ${field}.`;
    }
    if (issue.code === 'invalid_value')
      return `Use one of the allowed values for ${field} from tools/list.`;
    if (issue.code === 'custom') {
      switch (issue.message) {
        case 'Include diagnosticId when linking a skill.':
          return `For a card with a skillId, include ${field} from save_skill_diagnostic.`;
        case 'Use exactly one ___ blank for a cloze card.':
        case 'Use a complete sentence of 4 to 12 words on one line.':
          return `Check ${field}. ${issue.message}`;
        case 'Choose a valid option index.':
          return `Set ${field}.correctIndex to an option index starting at zero.`;
      }
    }
    return `Check ${field} against the format in tools/list.`;
  });
  return [...new Set(corrections)].join(' ');
}

export function limitIssueText(issue: z.ZodIssue, path: string): string | undefined {
  const field = path || 'input';
  const origin = 'origin' in issue ? issue.origin : undefined;
  if (issue.code === 'too_big' && 'maximum' in issue) {
    if (origin === 'array') {
      return `${field} must list at most ${String(issue.maximum)} ${Number(issue.maximum) === 1 ? 'item' : 'items'}.`;
    }
    if (origin === 'string') {
      return `${field} must be at most ${String(issue.maximum)} characters.`;
    }
    const comparison = issue.inclusive === false ? 'less than' : 'at most';
    return `${field} must be ${comparison} ${String(issue.maximum)}.`;
  }
  if (issue.code === 'too_small' && 'minimum' in issue) {
    if (origin === 'array') {
      return `${field} must list at least ${String(issue.minimum)} ${Number(issue.minimum) === 1 ? 'item' : 'items'}.`;
    }
    if (origin === 'string' && Number(issue.minimum) <= 1) return `${field} is required.`;
    if (origin === 'string') {
      return `${field} must be at least ${String(issue.minimum)} characters.`;
    }
    const comparison = issue.inclusive === false ? 'greater than' : 'at least';
    return `${field} must be ${comparison} ${String(issue.minimum)}.`;
  }
}
