import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  loadContentFromDirectory,
  loadContentReportFromDirectory,
  loadContentUncheckedFromDirectory,
} from '../course/load.js';
import type { ContentIndex } from '../course/types.js';

const cliRoot = dirname(fileURLToPath(import.meta.url));
export const repoRoot = resolve(cliRoot, '../../../..');
export const templateRoot = join(cliRoot, 'template');
export const resourceRoot = existsSync(join(repoRoot, 'apps/api')) ? repoRoot : templateRoot;

const options = {
  help: { type: 'boolean', short: 'h' },
  pack: { type: 'string' },
  title: { type: 'string' },
  domain: { type: 'string' },
  requires: { type: 'string' },
  course: { type: 'string' },
  unit: { type: 'string' },
  kind: { type: 'string' },
} as const;
const simulateOptions = {
  ...options,
  courses: { type: 'string' },
  days: { type: 'string' },
  driver: { type: 'string' },
  out: { type: 'string' },
  profiles: { type: 'string' },
} as const;

const helpText: Record<string, string> = {
  root: 'academy init <dir> --title <title> | check [dir] | prereqs <topic-id> | dev [dir] | new <topic|lesson|course> ... | sources <add|list> ... | weights verify ... | simulate ...',
  init: 'academy init <dir> --title <subject title>',
  check: 'academy check [dir] [--pack <dir>]',
  prereqs: 'academy prereqs <topic-id> [--pack <dir>]',
  dev: 'academy dev [dir] [--pack <dir>]',
  'new topic':
    'academy new topic <id> --title <title> [--domain <id>] [--requires a,b] [--course <id> --unit <n>] [--pack <dir>]',
  'new lesson': 'academy new lesson <topic-id> [--pack <dir>]',
  'new course': 'academy new course <id> --title <title> [--pack <dir>]',
  'sources add': 'academy sources add <file> [--title <title>] [--kind <kind>] [--pack <dir>]',
  'sources list': 'academy sources list [--pack <dir>]',
  'weights verify': 'academy weights verify <uses.yaml> [--pack <dir>]',
  simulate:
    'academy simulate [dir] [--pack <dir>] [--days <n>] [--profiles <list|all>] [--out <dir>] [--courses <list>]',
};

export function showHelp(command = 'root') {
  if (command === 'root') {
    const commands = Object.entries(helpText)
      .filter(([name]) => name !== 'root')
      .map(([, usage]) => `  ${usage}`)
      .join('\n');
    console.log(`Usage:\n${commands}`);
    return;
  }
  console.log(helpText[command] ?? helpText.root);
}

export function parseOptions(args: string[]) {
  return parseArgs({ args, options, allowPositionals: true });
}

export function parseSimulateOptions(args: string[]) {
  return parseArgs({ args, options: simulateOptions, allowPositionals: true });
}

export function invocationDirectory(): string {
  return process.env.INIT_CWD ?? process.cwd();
}

function defaultPackDirectory(): string {
  return (
    process.env.CONTENT_DIR ??
    (existsSync(join(invocationDirectory(), 'curriculum.yaml')) ? '.' : 'content')
  );
}

export function packPath(positionals: string[], pack?: string): string {
  return resolve(invocationDirectory(), pack ?? positionals[0] ?? defaultPackDirectory());
}

export async function loadContent(directory = defaultPackDirectory()): Promise<ContentIndex> {
  return loadContentFromDirectory(resolve(invocationDirectory(), directory));
}

export async function loadContentUnchecked(
  directory = defaultPackDirectory(),
): Promise<ContentIndex> {
  return loadContentUncheckedFromDirectory(resolve(invocationDirectory(), directory));
}

export async function loadContentReport(
  directory = defaultPackDirectory(),
  onDocument?: (value: unknown, file: string) => void,
) {
  return loadContentReportFromDirectory(resolve(invocationDirectory(), directory), onDocument);
}

export function fail(message: string): never {
  throw new Error(message);
}

export function kebab(value: string, label: string): string {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) fail(`${label} must be kebab-case.`);
  return value;
}

export function requirePack(directory: string): void {
  if (!existsSync(join(directory, 'curriculum.yaml'))) {
    fail(`No course pack at ${directory} (missing curriculum.yaml).`);
  }
}

export async function loadPack(directory: string) {
  requirePack(directory);
  return loadContent(directory);
}
