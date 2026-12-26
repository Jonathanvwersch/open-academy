export type Result = { structuredContent?: unknown; isError?: boolean; content?: unknown };

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function payload({ structuredContent, content }: Result) {
  if (record(structuredContent) && record(structuredContent.data)) return structuredContent.data;
  const text = Array.isArray(content) && content[0]?.text;
  if (typeof text === 'string') {
    try {
      const value: unknown = JSON.parse(text);
      if (record(value))
        return 'data' in value ? (record(value.data) ? value.data : undefined) : value;
    } catch {
      // Ignore host diagnostics and malformed responses.
    }
  }
  return record(structuredContent) && !('data' in structuredContent)
    ? structuredContent
    : undefined;
}
