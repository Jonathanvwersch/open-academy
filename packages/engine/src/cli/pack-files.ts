import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseDocument, stringify } from 'yaml';
import { fail } from './command-context.js';

export function writeYaml(file: string, value: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, stringify(value), 'utf8');
}

export function editYaml(
  file: string,
  update: (document: ReturnType<typeof parseDocument>) => void,
): string {
  const document = parseDocument(readFileSync(file, 'utf8'));
  if (document.errors.length) fail(`Cannot parse ${file}: ${document.errors[0]?.message}`);
  update(document);
  return document.toString();
}

export function walkYaml(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);
    return entry.isDirectory() ? walkYaml(file) : /\.ya?ml$/i.test(entry.name) ? [file] : [];
  });
}
