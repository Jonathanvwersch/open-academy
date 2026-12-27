import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const root = fileURLToPath(new URL('../src/features/mcp-apps/widgets/', import.meta.url));
const output = resolve(root, '../generated');
const check = process.argv.includes('--check');

// Keep the embedded fonts' license notices with each standalone document.
const notices = [];
for (const font of ['newsreader', 'source-sans-3']) {
  const license = new URL(import.meta.resolve(`@fontsource-variable/${font}/LICENSE`));
  const text = (await readFile(license, 'utf8')).replace(/^-+$/gm, '').replace(/\s+/g, ' ');
  notices.push(`<!-- ${font} ${text} -->`);
}

const entries = (await readdir(root)).filter((file) => file.endsWith('.html')).sort();
if (!entries.length) throw new Error('No widget entries found');
if (!check) await mkdir(output, { recursive: true });
for (const file of await readdir(output)) {
  if (!file.endsWith('.html') || entries.includes(file)) continue;
  if (check)
    throw new Error(`Obsolete widget ${file}. Run pnpm --filter @academy/api widgets:build`);
  await rm(resolve(output, file));
}

// Build each entry separately so shared modules never become external chunks.
for (const name of entries) {
  const result = await build({
    root,
    configFile: false,
    publicDir: false,
    plugins: [viteSingleFile()],
    build: {
      write: false,
      modulePreload: false,
      rolldownOptions: { input: resolve(root, name) },
    },
  });
  const source = result.output.find((file) => file.fileName === name)?.source;
  if (typeof source !== 'string') throw new Error(`Missing widget ${name}`);
  const html = [source, ...notices].join('\n');
  const path = resolve(output, name);
  if (check) {
    if (html !== (await readFile(path, 'utf8'))) {
      throw new Error(`Stale ${name}. Run pnpm --filter @academy/api widgets:build`);
    }
  } else {
    await writeFile(path, html);
  }
}
