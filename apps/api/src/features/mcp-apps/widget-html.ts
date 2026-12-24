import { readFileSync } from 'node:fs';

export function readWidgetHtml(name: string): string {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error('Invalid widget name');
  return readFileSync(new URL(`./generated/${name}.html`, import.meta.url), 'utf8');
}
