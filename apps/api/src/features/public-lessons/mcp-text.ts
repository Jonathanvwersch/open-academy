// Unicode mode matches lone surrogates without splitting valid pairs.
export function sanitizeMcpText(value: string) {
  return value.replace(/[\p{Cc}\p{Cs}\p{Bidi_Control}]/gu, (character) =>
    '\t\n\r'.includes(character) ? character : '',
  );
}
