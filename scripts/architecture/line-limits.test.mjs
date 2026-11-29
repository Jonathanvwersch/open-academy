import assert from 'node:assert/strict';
import test from 'node:test';
import { sourceLineLimitError } from './check.mjs';
import { fixture } from './fixture.test-support.mjs';

test('enforces the 500-line threshold and documented caps', () => {
  assert.equal(sourceLineLimitError(500), null);
  assert.match(sourceLineLimitError(501), /split it below 500/);
  const allowance = { max: 520, reason: 'A one-line exception reason.' };
  assert.equal(sourceLineLimitError(520, allowance), null);
  assert.match(sourceLineLimitError(521, allowance), /above its 520-line cap/);
  assert.match(sourceLineLimitError(520, { max: 520, reason: ' \n ' }), /one-line reason/);
});

test('ignores the generated Vercel bundle output directory', () => {
  fixture(
    {
      'apps/api/dist-vercel/server.mjs': `${'// generated\n'.repeat(500)}// final`,
    },
    (errors) => assert.deepEqual(errors, []),
  );
});

test('checks source line limits, exact allowlist caps, and stale caps in fixtures', () => {
  const sidebar = 'apps/web/src/features/tutor/tutor-sidebar.tsx';
  const lines = (count) => `${'// line\n'.repeat(count)}`;

  fixture(
    {
      'apps/web/src/features/lessons/large.ts': `${'// line\n'.repeat(500)}// final`,
    },
    (errors) =>
      assert.ok(
        errors.some((error) => error.includes('source has 501 lines; split it below 500')),
        errors.join('\n'),
      ),
  );

  fixture({ [sidebar]: lines(1383) }, (errors) => assert.deepEqual(errors, []));
  fixture({ [sidebar]: lines(1384) }, (errors) =>
    assert.ok(
      errors.some((error) => error.includes('above its 1383-line cap')),
      errors.join('\n'),
    ),
  );
  fixture({ [sidebar]: lines(1382) }, (errors) =>
    assert.ok(
      errors.some((error) => error.includes('line cap is stale: lower it to 1382')),
      errors.join('\n'),
    ),
  );
});
