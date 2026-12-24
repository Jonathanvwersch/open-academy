import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const root = fileURLToPath(new URL('../src/features/mcp-apps/widgets/', import.meta.url));
const output = resolve(root, '../generated');
const check = process.argv.includes('--check');

// Build each entry separately so shared modules never become external chunks.
for (const name of ['smoke.html']) {
  const result = await build({
    root,
    configFile: false,
    publicDir: false,
    plugins: [viteSingleFile()],
    build: {
      write: false,
      rolldownOptions: { input: resolve(root, name) },
    },
  });
  const html = result.output.find((file) => file.fileName === name)?.source;
  if (typeof html !== 'string') throw new Error(`Missing widget ${name}`);
  const path = resolve(output, name);
  if (check) {
    if (html !== (await readFile(path, 'utf8'))) {
      throw new Error(`Stale ${name}. Run pnpm --filter @academy/api widgets:build`);
    }
  } else {
    await mkdir(output, { recursive: true });
    await writeFile(path, html);
  }
}
