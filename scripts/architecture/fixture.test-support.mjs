import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkArchitecture } from './check.mjs';

export function fixture(files, run) {
  const root = mkdtempSync(path.join(tmpdir(), 'academy-architecture-'));
  const defaults = {
    'package.json': JSON.stringify({ name: 'academy' }),
    'apps/web/package.json': JSON.stringify({
      name: '@academy/web',
      dependencies: { '@open-academy/engine': 'workspace:*' },
    }),
    'apps/api/package.json': JSON.stringify({
      name: '@academy/api',
      dependencies: { '@open-academy/engine': 'workspace:*' },
    }),
    'packages/engine/package.json': JSON.stringify({
      name: '@open-academy/engine',
      exports: {
        '.': './src/index.ts',
        './api': './src/api/index.ts',
        './node': './src/node.ts',
        './simulator': './src/simulator/index.ts',
        './store': './src/store/index.ts',
        './testing': './src/testing.ts',
        './internal/*': './src/*.ts',
      },
      dependencies: {
        mathjs: '15.2.0',
        'ts-fsrs': '6.0.0',
        yaml: '2.9.1',
        zod: '4.6.7',
      },
      devDependencies: { vitest: '5.1.0' },
    }),
    'packages/engine/src/index.ts': 'export const schedule = 1;',
    'packages/engine/src/api/index.ts':
      'export interface Lesson {id:string}; export function onScreenOptions() {};',
    'packages/engine/src/node.ts': 'export const value = 1;',
    'packages/engine/src/simulator/index.ts': 'export const value = 1;',
    'packages/engine/src/store/index.ts': 'export interface CourseStore {};',
    'packages/engine/src/testing.ts': 'export const value = 1;',
    'packages/engine/src/course/types.ts': 'export type ContentIndex = {};',
    'packages/engine/src/planner/scheduler.ts': 'export const schedule = 1;',
    'packages/engine/src/api/lessons.ts': 'export interface Lesson {id:string}',
  };
  try {
    for (const [file, source] of Object.entries({ ...defaults, ...files })) {
      const target = path.join(root, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, source);
    }
    run(checkArchitecture(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
