import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkArchitecture, sourceLineLimitError } from './check.mjs';

function fixture(files, run) {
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

test('permits feature-owned code, query entry points, aliases, and explicit package exports', () => {
  fixture(
    {
      'apps/web/src/features/lessons/queries.ts':
        "import type {Lesson} from '@open-academy/engine/api'; export const lesson:Lesson={id:'a'};",
      'apps/web/src/features/sessions/session-page.tsx':
        "import {lesson} from '@/features/lessons/queries.js'; export const value=lesson;",
    },
    (errors) => assert.deepEqual(errors, []),
  );
});

test('permits the API Vercel entry point and generated deployment adapter', () => {
  fixture(
    {
      'apps/api/src/vercel.ts': 'export default 1;',
      'api/index.ts': "export {default} from '../apps/api/dist-vercel/server.mjs';",
    },
    (errors) => assert.deepEqual(errors, []),
  );
});

test('permits public engine entries and relative imports within the engine', () => {
  fixture(
    {
      'apps/api/src/http/scheduler.ts':
        "import '@open-academy/engine'; import '@open-academy/engine/api'; import '@open-academy/engine/node'; import '@open-academy/engine/simulator'; import '@open-academy/engine/store'; import '@open-academy/engine/testing';",
      'packages/engine/src/course/load.ts':
        "import {createHash} from 'node:crypto'; import {readFile} from 'node:fs/promises'; import {resolve} from 'node:path'; export {createHash,readFile,resolve};",
      'packages/engine/src/cli/index.ts':
        "import {spawn} from 'node:child_process'; import {readFileSync} from 'node:fs'; import {resolve} from 'node:path'; import {fileURLToPath} from 'node:url'; import {parseArgs} from 'node:util'; import {schedule} from '../planner/scheduler.js'; export {spawn,readFileSync,resolve,fileURLToPath,parseArgs,schedule};",
    },
    (errors) => assert.deepEqual(errors, []),
  );
});

test('permits Node filesystem imports in the engine build script', () => {
  fixture(
    {
      'packages/engine/scripts/build.mjs':
        "import {cpSync,rmSync} from 'node:fs'; import {join} from 'node:path'; export {cpSync,rmSync,join};",
    },
    (errors) => assert.deepEqual(errors, []),
  );
});

test('forbids non-allowlisted Node imports in the engine build script', () => {
  fixture(
    {
      'packages/engine/scripts/build.mjs':
        "import {spawn} from 'node:child_process'; export {spawn};",
    },
    (errors) =>
      assert.ok(
        errors.some((error) =>
          error.includes(
            'packages/engine/scripts/build.mjs: browser-safe code cannot import node:child_process',
          ),
        ),
        errors.join('\n'),
      ),
  );
});

test('forbids Node builtins outside approved engine modules', () => {
  fixture(
    {
      'packages/engine/src/simulator/driver.ts':
        "import {readFile} from 'node:fs/promises'; export {readFile};",
    },
    (errors) =>
      assert.ok(
        errors.some((error) =>
          error.includes(
            'packages/engine/src/simulator/driver.ts: browser-safe code cannot import node:fs/promises',
          ),
        ),
        errors.join('\n'),
      ),
  );
});

test('forbids importing the CLI launcher as an engine source dependency', () => {
  fixture(
    {
      'packages/engine/src/simulator/driver.ts': "import 'tsx';",
    },
    (errors) =>
      assert.ok(
        errors.some((error) =>
          error.includes(
            'packages/engine/src/simulator/driver.ts: tsx does not belong in a browser-safe shared package',
          ),
        ),
        errors.join('\n'),
      ),
  );
});

test('forbids browser imports of engine', () => {
  fixture(
    {
      'apps/web/package.json': JSON.stringify({
        name: '@academy/web',
        dependencies: { '@open-academy/engine': 'workspace:*' },
      }),
      'apps/web/src/features/lessons/page.ts':
        "import {schedule} from '@open-academy/engine/planner/scheduler'; export {schedule};",
    },
    (errors) =>
      assert.ok(
        errors.some((error) =>
          error.includes('apps/web can import only browser-safe public engine exports'),
        ),
        errors.join('\n'),
      ),
  );
});

test('permits browser-safe imports from engine in the web app', () => {
  fixture(
    {
      'apps/web/src/features/lessons/page.ts':
        "import type {Lesson} from '@open-academy/engine/api'; export type {Lesson};",
    },
    (errors) => assert.deepEqual(errors, []),
  );
  fixture(
    {
      'apps/web/src/features/exercises/exercise-form.tsx':
        "import {onScreenOptions} from '@open-academy/engine/api'; export {onScreenOptions};",
    },
    (errors) => assert.deepEqual(errors, []),
  );
  fixture(
    {
      'apps/web/src/features/lessons/page.ts':
        "import {schedule} from '@open-academy/engine/planner/scheduler'; export {schedule};",
    },
    (errors) =>
      assert.ok(
        errors.some((error) =>
          error.includes('apps/web can import only browser-safe public engine exports'),
        ),
        errors.join('\n'),
      ),
  );
});

test('allows internal engine imports in tests but rejects them in production source', () => {
  fixture(
    {
      'apps/api/src/service.ts':
        "import type {ContentIndex} from '@open-academy/engine/internal/course/types'; export type {ContentIndex};",
      'apps/api/tests/engine-internals.test.ts':
        "import type {ContentIndex} from '@open-academy/engine/internal/course/types'; export type {ContentIndex};",
    },
    (errors) =>
      assert.ok(
        errors.some((error) => error.includes('engine internal imports are test-only')),
        errors.join('\n'),
      ),
  );
  fixture(
    {
      'apps/api/tests/engine-internals.test.ts':
        "import type {ContentIndex} from '@open-academy/engine/internal/course/types'; export type {ContentIndex};",
    },
    (errors) => assert.deepEqual(errors, []),
  );
});

test('rejects deep engine imports from production source and self-imports from the engine', () => {
  fixture(
    {
      'apps/api/src/learning/scheduler.ts':
        "import {schedule} from '@open-academy/engine/planner/scheduler'; export {schedule};",
    },
    (errors) =>
      assert.ok(
        errors.some((error) =>
          error.includes('engine imports must use one of the six public entries'),
        ),
        errors.join('\n'),
      ),
  );
  fixture(
    {
      'packages/engine/src/planner/scheduler.ts':
        "import {schedule} from '@open-academy/engine/planner/scheduler'; export {schedule};",
    },
    (errors) =>
      assert.ok(
        errors.some((error) => error.includes('engine source must use relative imports')),
        errors.join('\n'),
      ),
  );
});

test('engine API modules import only other API modules', () => {
  fixture(
    {
      'packages/engine/src/api/lessons.ts':
        "import type {ContentIndex} from '../course/types.js'; export type {ContentIndex};",
      'packages/engine/src/course/types.ts': 'export type ContentIndex = {};',
    },
    (errors) =>
      assert.ok(
        errors.some((error) =>
          error.includes('Engine API types may import only other API modules'),
        ),
        errors.join('\n'),
      ),
  );
});

test('allows Vitest in the shared learner-store contract without relaxing store boundaries', () => {
  const contract = 'packages/engine/src/store/learner-store.contract.ts';
  fixture({ [contract]: "export {describe} from 'vitest';" }, (errors) =>
    assert.deepEqual(errors, []),
  );
  fixture(
    {
      [contract]: "export {sql} from 'drizzle-orm';",
      'packages/engine/src/store/memory-store.ts': "export {describe} from 'vitest';",
    },
    (errors) => {
      assert.ok(
        errors.some((error) => error.startsWith(`${contract}: drizzle-orm does not belong`)),
      );
      assert.ok(errors.some((error) => error.includes('memory-store.ts: vitest does not belong')));
    },
  );
});

test('forbids engine imports of database and application code', () => {
  fixture(
    {
      'apps/api/src/config.ts': 'export const value=1;',
      'packages/engine/src/planner/database.ts':
        "import {sql} from 'drizzle-orm'; import {Hono} from 'hono'; export {sql,Hono};",
      'packages/engine/src/planner/api.ts':
        "import {value} from '../../../../apps/api/src/config.js'; export {value};",
      'packages/engine/src/planner/files.ts':
        "import {readFile} from 'node:fs/promises'; export {readFile};",
    },
    (errors) => {
      assert.ok(
        errors.some((error) => error.includes('browser-safe code cannot import node:fs/promises')),
        errors.join('\n'),
      );
      assert.ok(
        errors.some((error) => error.includes('drizzle-orm does not belong')),
        errors.join('\n'),
      );
      assert.ok(
        errors.some((error) => error.includes('hono does not belong')),
        errors.join('\n'),
      );
      assert.ok(
        errors.some((error) => error.includes('shared packages cannot depend on applications')),
        errors.join('\n'),
      );
    },
  );
});

for (const [label, source] of [
  ['type-only import', "import type {Secret} from '../../../../../apps/api/src/config.js';"],
  ['dynamic import', "export const value=import('../../../../../apps/api/src/config.js');"],
  [
    'type import expression',
    "export type Value=import('../../../../../apps/api/src/config.js').Secret;",
  ],
  ['re-export', "export {value} from '../../../../../apps/api/src/config.js';"],
]) {
  test(`rejects cross-application access through a ${label}`, () => {
    fixture(
      {
        'apps/api/src/config.ts': 'export interface Secret {value:string};export const value=1;',
        'apps/web/src/features/lessons/page.ts': source,
      },
      (errors) =>
        assert.ok(
          errors.some((error) => error.includes('web cannot import API')),
          errors.join('\n'),
        ),
    );
  });
}

test('rejects private cross-feature imports through aliases', () => {
  fixture(
    {
      'apps/web/src/features/lessons/internal.ts': 'export const value=1;',
      'apps/web/src/features/sessions/session-page.tsx':
        "export {value} from '@/features/lessons/internal.js';",
    },
    (errors) => assert.ok(errors.some((error) => error.includes('private to lessons'))),
  );
});

test('keeps shared UI below product features', () => {
  fixture(
    {
      'apps/web/src/components/button.ts': "import {value} from '../features/lessons/queries.js';",
      'apps/web/src/features/lessons/queries.ts': 'export const value=1;',
    },
    (errors) =>
      assert.ok(errors.some((error) => error.includes('shared frontend code cannot import'))),
  );
});

test('rejects private package paths and relative paths that bypass exports', () => {
  fixture(
    {
      'apps/web/src/features/lessons/page.ts':
        "import type {Lesson} from '@open-academy/engine/src/api/lessons'; import type {Lesson as Other} from '../../../../../packages/engine/src/api/lessons.js';",
    },
    (errors) => {
      assert.ok(errors.some((error) => error.includes('is private')));
      assert.ok(errors.some((error) => error.includes('explicit workspace package export')));
    },
  );
});

test('keeps engine API types browser-safe and independent from applications', () => {
  fixture(
    {
      'apps/api/src/config.ts': 'export const value=1;',
      'packages/engine/src/api/lessons.ts':
        "import {readFileSync} from 'node:fs'; export {value} from '../../../../apps/api/src/config.js';",
    },
    (errors) => {
      assert.ok(errors.some((error) => error.includes('browser-safe code')));
      assert.ok(errors.some((error) => error.includes('shared packages cannot depend')));
    },
  );
});

test('detects dependency cycles without rejecting a diamond-shaped graph', () => {
  const files = {
    'apps/web/src/features/lessons/a.ts': "import './b.js';import './c.js';",
    'apps/web/src/features/lessons/b.ts': "import './d.js';",
    'apps/web/src/features/lessons/c.ts': "import './d.js';",
    'apps/web/src/features/lessons/d.ts': 'export const value=1;',
  };
  fixture(files, (errors) => assert.deepEqual(errors, []));
  fixture({ ...files, 'apps/web/src/features/lessons/d.ts': "import './a.js';" }, (errors) =>
    assert.ok(errors.some((error) => error.includes('dependency cycle'))),
  );
});

test('validates source placement, naming, resolution, and suppression reasons', () => {
  fixture(
    {
      'apps/web/src/MixedComponents.tsx':
        "// biome-ignore lint/suspicious/noExplicitAny\nimport './missing.js';",
    },
    (errors) => {
      for (const message of [
        'kebab-case',
        'owning feature',
        'cannot resolve',
        'suppression must include a reason',
      ])
        assert.ok(
          errors.some((error) => error.includes(message)),
          message,
        );
    },
  );
});

test('permits generated routing files and required framework names', () => {
  fixture(
    {
      'apps/web/src/routeTree.gen.ts': "// biome-ignore lint\nimport './generated.js';",
      'apps/web/src/routes/__root.tsx': 'export const Route={};',
      'apps/web/src/routes/lessons.$conceptId.tsx': 'export const Route={};',
    },
    (errors) => assert.deepEqual(errors, []),
  );
});

test('requires direct dependency declarations and transport-free services', () => {
  fixture(
    {
      'apps/api/src/features/lessons/service.ts': "import {Hono} from 'hono';",
    },
    (errors) => {
      assert.ok(errors.some((error) => error.includes('declare hono')));
      assert.ok(errors.some((error) => error.includes('keep Hono in routes')));
    },
  );
});

test('enforces the 500-line threshold and documented caps', () => {
  assert.equal(sourceLineLimitError(500), null);
  assert.match(sourceLineLimitError(501), /split it below 500/);
  const allowance = { max: 520, reason: 'A one-line exception reason.' };
  assert.equal(sourceLineLimitError(520, allowance), null);
  assert.match(sourceLineLimitError(521, allowance), /above its 520-line cap/);
  assert.match(sourceLineLimitError(520, { max: 520, reason: ' \n ' }), /one-line reason/);
});
