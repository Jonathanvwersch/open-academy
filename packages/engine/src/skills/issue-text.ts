import type { z } from 'zod';

const kebabCase = 'lowercase kebab-case, such as activation-functions';

export function skillIssueText(error: z.ZodError): string {
  return [...new Set(error.issues.map((issue) => issueGuidance(issue)))].join(' ');
}

function issueGuidance(issue: z.ZodIssue): string {
  const path = fieldPath(issue.path);
  const parts = issue.path.map(String);
  if (issue.code === 'unrecognized_keys') {
    const keys = unrecognizedKeys(issue);
    if (keys.some((key) => key === 'on' || key === 'spaced' || key === 'phase')) {
      return 'Record on, spaced, and phase with update_skill_evidence, not on a diagnostic answer.';
    }
    return keys.length
      ? `Remove unrecognized ${keys.length === 1 ? 'key' : 'keys'} ${keys.join(', ')}.`
      : 'Remove unrecognized keys.';
  }
  const limit = limitIssueText(issue, path);
  if (limit) return limit;
  if (parts.includes('help')) {
    return `${namedPath(parts, 'help')} is required. Use none, hint, or explanation.`;
  }
  if (
    parts.some(
      (part) => part === 'id' || part === 'skillIds' || part === 'topicId' || part === 'courseId',
    )
  ) {
    return `${namedPath(parts, 'id', 'skillIds', 'topicId', 'courseId')} must be ${kebabCase}.`;
  }
  if (parts.includes('on')) return `${namedPath(parts, 'on')} must be a calendar day YYYY-MM-DD.`;
  if (parts.includes('phase')) return `${namedPath(parts, 'phase')} must be practice or review.`;
  if (parts.includes('spaced')) return `${namedPath(parts, 'spaced')} must be true or false.`;
  if (parts.includes('demonstrates')) {
    return `${namedPath(parts, 'demonstrates')} must be 1, 2, 3, 4, or 5.`;
  }
  if (parts.includes('result')) {
    return `${namedPath(parts, 'result')} must be correct, incorrect, or unknown.`;
  }
  if (parts.includes('skills') && !parts.includes('label')) {
    return 'skills must list 4 to 10 sub-skills. Each needs a lowercase kebab-case id and a label.';
  }
  if (parts.includes('probes') && parts.length === 1) {
    return 'probes must list the diagnostic answers so far. Each needs skillIds, demonstrates, result, and help.';
  }
  if (parts.includes('topic')) {
    return 'topic is required. Send a topic name of 1 to 160 characters.';
  }
  if (parts.includes('diagnosticId')) {
    return 'diagnosticId must be the id returned by save_skill_diagnostic.';
  }
  if (parts.includes('label')) {
    return `${namedPath(parts, 'label')} is required. Send a short skill label.`;
  }
  if (parts.includes('complete')) return 'complete must be true or false.';
  return path
    ? `${path} is invalid. Check the expected format and retry.`
    : 'Check the input fields and retry.';
}

function fieldPath(path: PropertyKey[]): string {
  return path.map((part) => (typeof part === 'number' ? String(part) : String(part))).join('.');
}

function namedPath(parts: string[], ...names: string[]): string {
  const index = parts.findIndex((part) => names.includes(part));
  return index >= 0 ? parts.slice(0, index + 1).join('.') : parts.join('.') || names[0] || 'field';
}

function unrecognizedKeys(issue: z.ZodIssue): string[] {
  if (issue.code !== 'unrecognized_keys' || !('keys' in issue) || !Array.isArray(issue.keys)) {
    return [];
  }
  return issue.keys.filter((key): key is string => typeof key === 'string');
}

function limitIssueText(issue: z.ZodIssue, path: string): string | undefined {
  const field = path || 'input';
  const origin = 'origin' in issue ? issue.origin : undefined;
  if (issue.code === 'too_big' && 'maximum' in issue) {
    if (origin === 'array') {
      return `${field} must list at most ${String(issue.maximum)} ${Number(issue.maximum) === 1 ? 'item' : 'items'}.`;
    }
    if (origin === 'string') {
      return `${field} must be at most ${String(issue.maximum)} characters.`;
    }
    return `${field} must be at most ${String(issue.maximum)}.`;
  }
  if (issue.code === 'too_small' && 'minimum' in issue) {
    if (origin === 'array') {
      return `${field} must list at least ${String(issue.minimum)} ${Number(issue.minimum) === 1 ? 'item' : 'items'}.`;
    }
    if (origin === 'string' && Number(issue.minimum) <= 1) return `${field} is required.`;
    if (origin === 'string') {
      return `${field} must be at least ${String(issue.minimum)} characters.`;
    }
    return `${field} must be at least ${String(issue.minimum)}.`;
  }
}
