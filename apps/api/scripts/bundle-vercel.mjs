import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serialize } from 'node:v8';
import { build } from 'esbuild';

const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputDirectory = resolve(apiRoot, 'dist-vercel');
const { loadContent } = await import(pathToFileURL(resolve(apiRoot, 'src/content/load.ts')).href);
const { loadDecks } = await import(pathToFileURL(resolve(apiRoot, 'src/content/decks.ts')).href);

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });

// Validate and index authored YAML at build time instead of on every function cold start.
// V8 serialization preserves the Maps and shared object references in ContentIndex.
await writeFile(
  resolve(outputDirectory, 'content.bin'),
  serialize({ content: await loadContent(), decks: loadDecks() }),
);

await build({
  entryPoints: [resolve(apiRoot, 'src/vercel.ts')],
  outfile: resolve(outputDirectory, 'server.mjs'),
  bundle: true,
  loader: { '.html': 'text' },
  plugins: [
    {
      name: 'inline-widgets',
      setup(builder) {
        // esbuild expands this glob-style require into a static lookup of HTML text imports.
        builder.onLoad({ filter: /[/\\]mcp-apps[/\\]widget-html\.ts$/ }, ({ path }) => ({
          resolveDir: dirname(path),
          contents: `export function readWidgetHtml(name) {
            return require('./generated/' + name + '.html');
          }`,
        }));
      },
    },
  ],
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: ['pdfjs-dist'],
  banner: {
    js: "import { createRequire as __cr } from 'node:module';\nconst require = __cr(import.meta.url);",
  },
});

await cp(resolve(apiRoot, 'src/features/tutor/prompts'), resolve(outputDirectory, 'prompts'), {
  recursive: true,
});

// PDF.js resolves its worker at runtime, so Vercel cannot rely on tracing the import.
const legacyPdf = new URL(import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs'));
const pdfAssets = resolve(outputDirectory, 'pdfjs');
await mkdir(pdfAssets, { recursive: true });
await Promise.all([
  cp(fileURLToPath(legacyPdf), resolve(pdfAssets, 'pdf.mjs')),
  cp(fileURLToPath(new URL('./pdf.worker.mjs', legacyPdf)), resolve(pdfAssets, 'pdf.worker.mjs')),
  cp(
    fileURLToPath(new URL('../../standard_fonts/', legacyPdf)),
    resolve(pdfAssets, 'standard_fonts'),
    {
      recursive: true,
    },
  ),
]);
