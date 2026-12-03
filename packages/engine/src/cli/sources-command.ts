import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { isSeq, parse, stringify } from 'yaml';
import { fail, invocationDirectory, kebab, loadPack, requirePack } from './command-context.js';
import { editYaml, writePackFiles } from './pack-files.js';

export async function addSource(
  file: string,
  title: string | undefined,
  kind: string | undefined,
  directory: string,
) {
  requirePack(directory);
  const sourceFile = resolve(invocationDirectory(), file);
  if (!existsSync(sourceFile) || !statSync(sourceFile).isFile())
    fail(`Source file not found: ${file}`);
  const filename = basename(sourceFile);
  const sourceId = basename(filename, extname(filename))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const id = kebab(sourceId, 'Source id');
  if (kind && !['pdf', 'notes', 'book', 'paper', 'slides', 'other'].includes(kind)) {
    fail(`Unknown source kind "${kind}".`);
  }
  const indexFile = join(directory, 'sources', 'index.yaml');
  mkdirSync(dirname(indexFile), { recursive: true });
  const entries = existsSync(indexFile)
    ? ((parse(readFileSync(indexFile, 'utf8')) as { sources?: Array<{ id: string }> }).sources ??
      [])
    : [];
  if (entries.some((source) => source.id === id)) fail(`Source "${id}" already exists.`);
  const target = join(directory, 'sources', filename);
  if (existsSync(target)) fail(`Source file already exists: ${target}`);
  const ignoreFile = join(directory, 'sources', '.gitignore');
  const ignoreRules = '*\n!index.yaml\n!.gitignore\n';
  const existingRules = existsSync(ignoreFile) ? readFileSync(ignoreFile, 'utf8') : '';
  const entry = {
    id,
    title: title ?? basename(filename, extname(filename)),
    file: filename,
    added: new Date().toISOString().slice(0, 10),
    ...(kind ? { kind } : {}),
  };
  const source = existsSync(indexFile)
    ? editYaml(indexFile, (document) => {
        const sources = document.get('sources', true);
        if (!isSeq(sources)) fail('Expected sources sequence in sources/index.yaml.');
        sources.add(entry);
      })
    : stringify({ sources: [entry] });
  writePackFiles([
    { file: target, contents: { copyFrom: sourceFile }, create: true },
    ...(!existingRules.includes(ignoreRules)
      ? [
          {
            file: ignoreFile,
            contents: `${existingRules}${existingRules.endsWith('\n') || !existingRules ? '' : '\n'}${ignoreRules}`,
          },
        ]
      : []),
    { file: indexFile, contents: source },
  ]);
}

export async function listSources(directory: string) {
  const content = await loadPack(directory);
  for (const source of content.sourceIndex?.sources ?? []) {
    const missing = !existsSync(join(directory, 'sources', source.file));
    console.log(`${source.id}\t${source.title}${missing ? '\tmissing' : ''}`);
  }
}
