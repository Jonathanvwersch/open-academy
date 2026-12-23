const COUNTED_SEGMENT = /```[\s\S]*?```|\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g;
const MASKED_SEGMENT = /\$\$[\s\S]*?\$\$|\$[^$]*\$|```[\s\S]*?```|~~~[\s\S]*?~~~|(`+)[\s\S]*?\1/g;
const LESSON_CONTEXT_PROMPT =
  /worked example|\bin our example\b|\bthe worked\b|\bin steps? \d|\bsteps? \d\b|\bthis step\b|\bin the picture\b|\bin the table\b|\bthe lesson'?s?\b|\bin the lesson\b|taught in the lesson|the car example|\bthe [\w-]+ (?:example|picture|argument|calculation)\b|\bthe example's\b/i;
const PERSONAL_PLOT_REFERENCE =
  /\b(?:using|looking at|refer to|based on) your (?:[\w-]+ ){0,4}(?:plots?|graphs?|charts?)\b/i;
const PLAIN_TEXT_MATH = /[A-Za-z]_[A-Za-z0-9({]|[A-Za-z][\u2080-\u2089]|[∇θ‖]/u;
const CURRENCY_MARKERS = [
  /(?<!\$)\$(?!\$)(\d+(?:,\d{3})*(?:\.\d+)?)(?=\s*(?:k\b|thousand\b|million\b|usd\b|dollars?\b))/gi,
  /(?<!\$)\$(?!\$)(\{\{=[^{}]+\}\})(?=\s*(?:,|and\b|k\b|thousand\b|million\b|usd\b|dollars?\b))/gi,
];

export function wordList(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, ' math ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function takeProse(prose: string, remaining: number) {
  if (remaining <= 0) return { text: '', count: 0 };
  let count = 0;
  let text = '';
  for (const part of prose.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      if (text) text += part;
      continue;
    }
    if (count >= remaining) break;
    text += part;
    count += 1;
  }
  return { text, count };
}

export function clipWords(text: string, max: number) {
  const trimmed = text.trim();
  if (wordList(trimmed).length <= max) return trimmed;
  let counted = 0;
  let output = '';
  let lastIndex = 0;
  for (const match of trimmed.matchAll(COUNTED_SEGMENT)) {
    const start = match.index ?? 0;
    const kept = takeProse(trimmed.slice(lastIndex, start), max - counted);
    output += kept.text;
    counted += kept.count;
    if (counted >= max) return output.trim();
    const segment = match[0];
    if (segment.startsWith('```')) {
      output += segment;
    } else {
      if (counted + 1 > max) return output.trim();
      output += segment;
      counted += 1;
    }
    lastIndex = start + segment.length;
  }
  return (output + takeProse(trimmed.slice(lastIndex), max - counted).text).trim();
}

function maskToken(index: number) {
  let value = index;
  let token = '';
  do {
    token = String.fromCharCode(97 + (value % 26)) + token;
    value = Math.floor(value / 26) - 1;
  } while (value >= 0);
  return `\uE000${token}\uE001`;
}

function mapPlainText(text: string, replace: (plain: string) => string) {
  const masks: string[] = [];
  const masked = text.replace(MASKED_SEGMENT, (segment) => {
    masks.push(segment);
    return maskToken(masks.length - 1);
  });
  return replace(masked).replace(/\uE000([a-z]+)\uE001/g, (_, token: string) => {
    let index = 0;
    for (const char of token) index = index * 26 + (char.charCodeAt(0) - 96);
    return masks[index - 1] ?? '';
  });
}

function sanitizeCurrency(text: string) {
  return CURRENCY_MARKERS.reduce((next, marker) => next.replace(marker, '$1'), text);
}

function wrapPlainMath(text: string) {
  return mapPlainText(text, (plain) =>
    plain.replace(/\S+/g, (token) => (PLAIN_TEXT_MATH.test(token) ? `$${token}$` : token)),
  );
}

function maskMathAndCode(text: string) {
  return text.replace(MASKED_SEGMENT, (segment) => ' '.repeat(segment.length));
}

function mixedNumberFormatting(text: string) {
  const numberTokens: Array<{ kind: 'math' | 'plain'; start: number; end: number }> = [];
  for (const match of text.matchAll(/\$[^$]*\$/g)) {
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
    if (/^\s*(?:,\s*(?:and|or)\s+|,|\s+and\s+|\s+or\s+)\s*$/i.test(joiner)) return true;
  }
  return false;
}

export function courseSafeProse(text: string) {
  return wrapPlainMath(sanitizeCurrency(text));
}

export function courseSafeOptionText(text: string) {
  let next = mapPlainText(courseSafeProse(text), (plain) =>
    plain.replace(
      /(?<![\w.)\]])[-\u2212]\d+(?:\.\d+)?/g,
      (value) => `$${value.replace('\u2212', '-')}$`,
    ),
  );
  if (mixedNumberFormatting(next)) {
    next = mapPlainText(next, (plain) =>
      plain.replace(/(?<![\w.])[+-]?\d+(?:\.\d+)?(?![\w]|\.\d)/g, (value) => `$${value}$`),
    );
  }
  return next;
}

export function uniqueOptionTexts(options: string[]) {
  const used = new Set<string>();
  return options.map((text) => {
    const safe = courseSafeOptionText(text);
    let candidate = safe;
    let suffix = 2;
    while (used.has(candidate.trim().toLowerCase())) {
      candidate = courseSafeOptionText(`${safe} (${suffix})`);
      suffix += 1;
    }
    used.add(candidate.trim().toLowerCase());
    return candidate;
  });
}

export function needsLessonOnly(prompt: string) {
  return LESSON_CONTEXT_PROMPT.test(prompt) || PERSONAL_PLOT_REFERENCE.test(prompt);
}

export function sanitizePackValue(value: unknown, key?: string): unknown {
  if (typeof value === 'string') {
    if (key === 'id' || key === 'type' || key === 'role' || key === 'dimension') return value;
    if (key === 'title') return sanitizeCurrency(value);
    return key === 'text' ? courseSafeOptionText(value) : courseSafeProse(value);
  }
  if (Array.isArray(value)) return value.map((entry) => sanitizePackValue(entry));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([childKey, child]) => [
        childKey,
        sanitizePackValue(child, childKey),
      ]),
    );
  }
  return value;
}
