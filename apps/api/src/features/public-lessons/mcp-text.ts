// Unicode mode matches lone surrogates without splitting valid pairs.
export function sanitizeMcpText(value: string) {
  return value.replace(/[\p{Cc}\p{Cs}\p{Bidi_Control}]/gu, (character) =>
    '\t\n\r'.includes(character) ? character : '',
  );
}

// Cleanup can both erase token separators and reveal previously hidden credentials.
export function redactMcpText(value: string, redact: (text: string) => string) {
  const masked = redact(value);
  const cleaned = sanitizeMcpText(masked);
  return cleaned === masked ? masked : redact(cleaned);
}
