import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

function pluginRoot() {
  let directory = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(directory, '.cursor-plugin', 'plugin.json'))) {
    const parent = dirname(directory);
    if (parent === directory) throw new Error('Cursor plugin root not found');
    directory = parent;
  }
  return directory;
}

function parseRule(text: string) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) throw new Error('rule is missing frontmatter');
  const front = new Map<string, string | boolean>();
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const separator = line.indexOf(':');
    if (separator <= 0) throw new Error(`bad frontmatter line ${line}`);
    const key = line.slice(0, separator).trim();
    const raw = line.slice(separator + 1).trim();
    front.set(key, raw === 'true' || raw === 'false' ? raw === 'true' : raw);
  }
  return { front, body: match[2].trim() };
}

test('the Cursor plugin registers an always-on Open Academy onboarding rule', () => {
  const root = pluginRoot();
  const manifest = JSON.parse(
    readFileSync(join(root, '.cursor-plugin', 'plugin.json'), 'utf8'),
  ) as { rules?: unknown; skills?: unknown; mcpServers?: unknown };
  expect(manifest.rules).toBe('./rules');
  expect(manifest.skills).toBe('./skills/');
  expect(manifest.mcpServers).toBe('./.mcp.json');
  const rulesPath = String(manifest.rules);
  expect(rulesPath.startsWith('/')).toBe(false);
  expect(rulesPath.split(/[\\/]/)).not.toContain('..');
  const rulesDir = resolve(root, rulesPath);
  expect(relative(root, rulesDir).startsWith('..')).toBe(false);
  expect(existsSync(rulesDir)).toBe(true);

  const ruleFiles = readdirSync(rulesDir).filter((name) => name.endsWith('.mdc'));
  expect(ruleFiles).toContain('open-academy-onboarding.mdc');
  for (const name of ruleFiles) {
    const { front } = parseRule(readFileSync(join(rulesDir, name), 'utf8'));
    expect(typeof front.get('description')).toBe('string');
    expect(String(front.get('description')).length).toBeGreaterThan(0);
    expect(typeof front.get('alwaysApply')).toBe('boolean');
  }

  const { front, body } = parseRule(
    readFileSync(join(rulesDir, 'open-academy-onboarding.mdc'), 'utf8'),
  );
  expect([...front.keys()]).toEqual(['description', 'alwaysApply']);
  expect(front.get('alwaysApply')).toBe(true);
  const description = String(front.get('description'));
  expect(description).not.toMatch(/[:—–]/);
  expect(body).not.toMatch(/[:—–]/);
  expect(body).toContain('mentions Open Academy');
  expect(body).toContain('asks what Open Academy can do');
  expect(body).toContain('how to start with Open Academy');
  expect(body).toContain('learn, study, quiz, or build a course');
  expect(body).toContain('without naming a specific lesson or action yet');
  expect(body).toContain('get_started');
  expect(body).toContain('instead of listing raw tool names');
  expect(body).toContain('follow the short script it returns');
  expect(body).toContain(
    'Do not interrupt normal coding tasks that are not about learning or Open Academy.',
  );
  expect(body).toContain('If they already named a lesson or a concrete action');
});
