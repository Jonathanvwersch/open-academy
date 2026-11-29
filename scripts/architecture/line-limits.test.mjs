import assert from 'node:assert/strict';
import test from 'node:test';
import { sourceLineLimitError } from './check.mjs';
import { fixture } from './fixture.test-support.mjs';
import { sourceLineAllowlist } from './policy.mjs';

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
  const allowlistEntry = Object.entries(sourceLineAllowlist).find(([, entry]) => entry.max > 501);
  assert.ok(allowlistEntry, 'expected a sourceLineAllowlist entry with max > 501');
  const [allowlistedFile, { max }] = allowlistEntry;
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

  fixture({ [allowlistedFile]: lines(max) }, (errors) => assert.deepEqual(errors, []));
  fixture({ [allowlistedFile]: lines(max + 1) }, (errors) =>
    assert.ok(
      errors.some((error) => error.includes(`above its ${max}-line cap`)),
      errors.join('\n'),
    ),
  );
  fixture({ [allowlistedFile]: lines(max - 1) }, (errors) =>
    assert.ok(
      errors.some((error) => error.includes(`line cap is stale: lower it to ${max - 1}`)),
      errors.join('\n'),
    ),
  );
});
