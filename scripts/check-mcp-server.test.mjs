import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateAgainstSchema } from './check-mcp-server.mjs';

const server = JSON.parse(readFileSync(new URL('../server.json', import.meta.url), 'utf8'));

test('server.json matches the official MCP registry schema', () => {
  assert.deepEqual(validateAgainstSchema(server), []);
  assert.equal(server.name, 'io.github.jonathanvwersch/open-academy');
  assert.equal(server.remotes[0].type, 'streamable-http');
  assert.equal(server.remotes[0].url, 'https://app.openacademy.dev/api/mcp/study');
  assert.ok(server.description.length <= 100);
  assert.equal(server.description.includes(':'), false);
  assert.equal(server.description.includes('—'), false);
});

test('the registry schema rejects an oversized description', () => {
  const invalid = { ...server, description: 'x'.repeat(101) };
  assert.ok(validateAgainstSchema(invalid).some((error) => error.includes('description')));
});
