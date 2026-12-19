import { readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { parse } from 'yaml';

const guideFile = new URL('../../docs/first-course.md', import.meta.url);
const guidePath = 'docs/first-course.md';
const tutorSkillFile = new URL('../../skills/tutor/SKILL.md', import.meta.url);
const tutorSkillPath = 'skills/tutor/SKILL.md';

function servePublicMarkdown(name: string, file: URL, publicPath: string): Plugin {
  return {
    name,
    configureServer(server) {
      server.middlewares.use(`/${publicPath}`, (_request, response, next) => {
        readFile(file, 'utf8').then((text) => {
          response.setHeader('Content-Type', 'text/markdown; charset=utf-8');
          response.end(text);
        }, next);
      });
    },
    async generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: publicPath,
        source: await readFile(file, 'utf8'),
      });
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('./', import.meta.url)),
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  define: {
    __ACADEMY_COURSE_ENTRIES__: JSON.stringify(
      Object.fromEntries(
        readdirSync(new URL('../../content/courses/', import.meta.url))
          .filter((name) => name.endsWith('.yaml'))
          .map((name) => {
            const { id, entrySkills, outcomes } = parse(
              readFileSync(new URL(`../../content/courses/${name}`, import.meta.url), 'utf8'),
            );
            return [id, { entrySkills, outcomes }];
          }),
      ),
    ),
  },
  plugins: [
    servePublicMarkdown('public-course-authoring-guide', guideFile, guidePath),
    servePublicMarkdown('public-tutor-skill', tutorSkillFile, tutorSkillPath),
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
    }),
    react(),
    tailwindcss(),
  ],
  server: {
    host: '0.0.0.0',
    port: Number(process.env.VITE_PORT ?? '5173'),
    strictPort: true,
    proxy: {
      '/.well-known': {
        target: `http://127.0.0.1:${process.env.PORT ?? '3001'}`,
        changeOrigin: false,
      },
      '/api': {
        target: `http://127.0.0.1:${process.env.PORT ?? '3001'}`,
        changeOrigin: false,
      },
    },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
