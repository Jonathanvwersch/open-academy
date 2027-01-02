import type { z } from 'zod';

// Only show schema field names and array indexes. Record keys can contain user data.
export function inputCorrections(
  error: z.ZodError,
  contract: z.core.JSONSchema.JSONSchema,
  args?: unknown,
) {
  const fields = new Set<string>();
  function collect(node: unknown) {
    if (!node || typeof node !== 'object') return;
    if ('properties' in node && node.properties)
      for (const key of Object.keys(node.properties)) fields.add(key);
    for (const child of Object.values(node)) collect(child);
  }
  collect(contract);
  // Number file entries in request order without reflecting arbitrary record keys.
  const files = args && typeof args === 'object' && 'files' in args ? args.files : undefined;
  const positions = new Map(
    Object.keys(files && typeof files === 'object' ? files : {}).map((key, index) => [key, index]),
  );
  const corrections = error.issues.map((issue) => {
    let value = args;
    const path = issue.path
      .map((key, index) => {
        const parent = value && typeof value === 'object' ? value : {};
        value = Object.hasOwn(parent, key) ? Reflect.get(parent, key) : undefined;
        if (index === 1 && issue.path[0] === 'files')
          return `entry.${positions.get(String(key)) ?? 'unknown'}`;
        return typeof key === 'number' || fields.has(String(key)) ? key : 'entry';
      })
      .join('.');
    const field = path || 'input';
    const check = `Check ${field}.`;
    const item = path.startsWith('items.');
    const limit = limitIssueText(issue, item ? 'This field' : path);
    if (limit) return item ? `${check} ${limit}` : limit;
    if (issue.code === 'unrecognized_keys') {
      if (item && value && typeof value === 'object') {
        const extras = new Set(issue.keys);
        return Object.keys(value)
          .flatMap((key, index) =>
            extras.has(key)
              ? [
                  `${check} Remove field number ${index + 1} in the submitted object. It is not listed in tools/list.`,
                ]
              : [],
          )
          .join(' ');
      }
      return `${check} Remove extra fields not listed in tools/list.`;
    }
    if (issue.code === 'invalid_type') {
      if (path.startsWith('files.entry.'))
        return `${check} Use a YAML string or null to delete the file.`;
      return `${check} Use the ${issue.expected} type.`;
    }
    if (issue.code === 'invalid_format') {
      if (issue.format === 'uuid') return `${check} Use a valid UUID.`;
      if (path === 'lesson.series.id' || issue.message.includes('kebab-case'))
        return `Use lowercase kebab-case for ${field}.`;
    }
    if (issue.code === 'invalid_value') {
      const example =
        typeof value === 'string' && /^[A-C][0-9]$/u.test(value)
          ? ` “${value}” is unsupported.`
          : '';
      const options = issue.values.map(String);
      if (options.every((option) => /^[a-zA-Z0-9_-]+$/u.test(option)))
        return `${check}${example} Choose from ${options.join(', ')}.`;
      return `${check} Use one of the allowed values from tools/list.`;
    }
    if (issue.code === 'custom') {
      switch (issue.message) {
        case 'Include diagnosticId when linking a skill.':
          return `${check} For a card with a skillId, include diagnosticId from save_skill_diagnostic.`;
        case 'Use a valid UUID from save_skill_diagnostic.':
        case 'Unknown day in dailyMinutes.':
        case 'Multiple keys refer to the same day.':
        case 'Supply exactly one of deckId or deckTitle.':
        case 'Use exactly one ___ blank for a cloze card.':
        case 'Use a complete sentence of 4 to 12 words on one line.':
          return `Check ${field}. ${issue.message}`;
        case 'Choose a valid option index.': {
          const index =
            value && typeof value === 'object' && 'correctIndex' in value
              ? value.correctIndex
              : undefined;
          const received = typeof index === 'number' && index < 1000 ? ` Received ${index}.` : '';
          return `Check ${field}.correctIndex.${received} Choose an option index starting at zero.`;
        }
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
