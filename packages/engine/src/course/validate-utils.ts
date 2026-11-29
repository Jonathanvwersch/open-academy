import type { ContentIssue, ContentSourceData } from './types.js';

export type ConceptEntry = {
  value: ContentSourceData['concepts'][number]['value'];
  file: string;
};
export type ExerciseEntry = {
  concept: string;
  file: string;
  value: ContentSourceData['exercises'][number]['value'];
};
export type ProjectEntry = {
  value: ContentSourceData['projects'][number]['value'];
  file: string;
};
export type LessonEntry = {
  file: string;
  value: ContentSourceData['lessons'][number]['value'];
};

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

const STRING_VALUE_METADATA_KEYS = new Set([
  'id',
  'type',
  'role',
  'dimension',
  'category',
  'knowledge_point',
]);

export function addIssue(issues: ContentIssue[], file: string, id: string, message: string) {
  issues.push({ file, id: id || '<file>', message });
}

export function stringValues(
  value: unknown,
  excludedKeys: ReadonlySet<string> = new Set(),
): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap((entry) => stringValues(entry, excludedKeys));
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value)
      .filter(([key]) => !STRING_VALUE_METADATA_KEYS.has(key) && !excludedKeys.has(key))
      .flatMap(([, child]) => stringValues(child, excludedKeys));
  }
  return [];
}

export function valueDomain(concept: { id: string }, data: ContentSourceData): string {
  return data.concepts.find((entry) => entry.value.id === concept.id)?.domain ?? '<unknown>';
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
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

export function validateSvgText(text: string, file: string, id: string, issues: ContentIssue[]) {
  for (const match of text.matchAll(SVG_FENCE)) {
    const meta = match[1]?.trim();
    if (meta && meta !== 'academy-visual=eigen-directions') {
      addIssue(issues, file, id, `unsupported SVG visualization metadata: ${meta}`);
    }
    const error = svgIssue(match[2] ?? '');
    if (error) addIssue(issues, file, id, `invalid SVG: ${error}`);
  }
}

export function validateCurrencyText(
  text: string,
  file: string,
  id: string,
  issues: ContentIssue[],
) {
  if (CURRENCY_MARKERS.some((marker) => marker.test(text))) {
    addIssue(issues, file, id, 'currency prices must not use a dollar sign before a number');
  }
}
