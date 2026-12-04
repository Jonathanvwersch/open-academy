import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const guideFile = new URL('../../docs/first-course.md', import.meta.url);
const guidePath = 'docs/first-course.md';
export default defineConfig({
  root: fileURLToPath(new URL('./', import.meta.url)),
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    {
      name: 'public-course-authoring-guide',
      configureServer(server) {
        server.middlewares.use(`/${guidePath}`, (_request, response, next) => {
          readFile(guideFile, 'utf8').then((guide) => {
            response.setHeader('Content-Type', 'text/markdown; charset=utf-8');
            response.end(guide);
          }, next);
        });
      },
      async generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: guidePath,
          source: await readFile(guideFile, 'utf8'),
        });
      },
    },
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
      '/.well-known/oauth-': {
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
