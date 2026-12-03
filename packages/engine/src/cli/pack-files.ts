import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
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

type PackEdit = { file: string; contents: string | { copyFrom: string }; create?: boolean };

/** Stage every output before publishing any. Retain the old inode until the batch succeeds. */
export function writePackFiles(edits: PackEdit[]) {
  const staging: string[] = [];
  const applied: Array<{ file: string; backup?: string }> = [];
  try {
    const prepared = edits.map(({ file: requestedFile, contents, create }) => {
      const file =
        !create && existsSync(requestedFile) ? realpathSync(requestedFile) : requestedFile;
      const parent = dirname(file);
      mkdirSync(parent, { recursive: true });
      const temp = mkdtempSync(join(parent, '.academy-edit-'));
      staging.push(temp);
      const staged = join(temp, 'next');
      let backup: string | undefined;
      if (existsSync(file)) {
        if (create) fail(`Refusing to overwrite existing file: ${file}`);
        backup = join(temp, 'previous');
        linkSync(file, backup);
        copyFileSync(file, staged);
      }
      if (typeof contents === 'string') writeFileSync(staged, contents);
      else copyFileSync(contents.copyFrom, staged);
      return { file, staged, backup };
    });
    for (const { file, staged, backup } of prepared) {
      if (backup) renameSync(staged, file);
      else linkSync(staged, file);
      applied.push({ file, backup });
    }
  } catch (error) {
    for (const { file, backup } of applied.reverse()) {
      if (backup) renameSync(backup, file);
      else unlinkSync(file);
    }
    throw error;
  } finally {
    for (const directory of staging) rmSync(directory, { recursive: true, force: true });
  }
}
