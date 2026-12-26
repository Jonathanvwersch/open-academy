import { readFileSync } from 'node:fs';
import { balancedShard } from './balanced-shard.ts';

const [index, count, suite] = process.argv.slice(2);
// Rounded durations from GitHub Actions runs 47754563611 and 47755815623. Give new tests a
// default estimate so they are distributed along with the known tests.
const secondsByTest = new Map<string, number>(
  Object.entries(
    JSON.parse(readFileSync(new URL('./browser-durations.json', import.meta.url), 'utf8')),
  ),
);
const lines = readFileSync(0, 'utf8').trim().split('\n');
const summary = lines.pop()?.match(/^Total: (\d+) tests? in \d+ files?$/);
if (lines.shift() !== 'Listing tests:' || Number(summary?.[1]) !== lines.length) {
  throw new Error('Could not read the complete Playwright test list.');
}

const groups = new Map<string, { test: string[]; path: string; seconds: number }>();
for (const line of lines) {
  const entry = line.trim();
  const match = entry.match(/^\[.+?\] › (.+?):\d+:\d+ › (.+)$/);
  if (!match) throw new Error(`Unexpected Playwright test list entry: ${line}`);
  const [, file, title] = match;
  const key = `${file} › ${title}`;
  // This file uses Playwright serial mode, so its tests share a shard.
  const path = file === 'stable-problem-card.spec.ts' ? file : entry;
  const group = groups.get(path) ?? { test: [], path, seconds: 0 };
  group.test.push(entry);
  const authoredOnly = suite === 'fixture' && title.includes('@authored');
  group.seconds += authoredOnly ? 0.25 : (secondsByTest.get(key) ?? 2);
  groups.set(path, group);
}

// The fixture job lists the full suite on every PR, including the sandboxed MCP apps.
if (suite === 'fixture' && !lines.some((line) => line.includes(' › mcp-widgets.spec.ts:'))) {
  throw new Error('Playwright did not discover the MCP widget tests.');
}

const shard = balancedShard([...groups.values()], Number(index), Number(count)).flat();
if (shard.length === 0) throw new Error('Expected at least one Playwright test in the shard.');
process.stdout.write(`${shard.join('\n')}\n`);
