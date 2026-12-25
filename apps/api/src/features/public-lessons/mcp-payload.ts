import { redactMcpText, sanitizeMcpText } from './mcp-text.js';

const stringCap = 8_000;
const payloadCap = 32 * 1024;
const maxDepth = 32;
const redacted = '[redacted]';
const truncated = '[truncated]';
const sensitive = new Set([
  'authorization',
  'token',
  'access_token',
  'refresh_token',
  'password',
  'secret',
  'api_key',
  'cookie',
]);

export function sanitizeMcpPayload(value: unknown): unknown {
  if (value === undefined) return null;
  try {
    return boundPayload(value);
  } catch (error) {
    console.error(
      'mcp payload sanitize failed',
      error instanceof Error ? error.message : 'unknown error',
    );
    return null;
  }
}

function boundPayload(value: unknown): unknown {
  let cap = stringCap;
  let sanitized = sanitizeValue(value, cap, 0);
  while (encodedSize(sanitized) > payloadCap && cap > 64) {
    cap = Math.floor(cap / 2);
    sanitized = sanitizeValue(value, cap, 0);
  }
  if (encodedSize(sanitized) <= payloadCap) return sanitized;
  const encoded = JSON.stringify(sanitized) ?? '';
  return capString(encoded, payloadCap - truncated.length);
}

function encodedSize(value: unknown) {
  const encoded = JSON.stringify(value);
  return encoded === undefined ? Number.POSITIVE_INFINITY : encoded.length;
}

function sanitizeValue(value: unknown, cap: number, depth: number): unknown {
  if (depth > maxDepth) return truncated;
  if (typeof value === 'string') return capString(redactMcpText(value, redactString), cap);
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return capString(value.toString(), cap);
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, cap, depth + 1));
  }
  if (typeof value === 'object') return sanitizeObject(value, cap, depth);
  return null;
}

function sanitizeObject(value: object, cap: number, depth: number) {
  const output: Record<string, unknown> = {};
  for (const [rawKey, item] of Object.entries(value)) {
    const key = sanitizeMcpText(rawKey);
    if (Object.hasOwn(output, key)) {
      output[key] = '[key collision]';
      continue;
    }
    Object.defineProperty(output, key, {
      value: sensitiveKey(key) ? redacted : sanitizeValue(item, cap, depth + 1),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return output;
}

function sensitiveKey(key: string) {
  const lower = key.toLowerCase();
  if (sensitive.has(lower)) return true;
  const compact = lower.replaceAll(/[-_\s]/g, '');
  return (
    compact === 'authorization' ||
    compact === 'token' ||
    compact === 'accesstoken' ||
    compact === 'refreshtoken' ||
    compact === 'password' ||
    compact === 'secret' ||
    compact === 'apikey' ||
    compact === 'cookie'
  );
}

function redactString(value: string) {
  return value
    .replace(/bearer\s+\S+/gi, `bearer ${redacted}`)
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, redacted)
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, redacted)
    .replace(/\bghp_[A-Za-z0-9]{8,}\b/g, redacted)
    .replace(/\bgithub_pat_[A-Za-z0-9_]{8,}\b/g, redacted)
    .replace(/\bxox[a-zA-Z]-[A-Za-z0-9-]{8,}\b/g, redacted);
}

function capString(value: string, cap: number) {
  if (value.length <= cap) return value;
  return `${sanitizeMcpText(value.slice(0, cap))}${truncated}`;
}
