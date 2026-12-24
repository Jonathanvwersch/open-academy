import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test, vi } from 'vitest';
import { publicToolNames, studyToolNames } from '../../../tests/mcp/tool-names.fixture.js';
import { toolSelectionEvals } from '../../../tests/mcp/tool-selection-evals.fixture.js';
import { createApp } from '../../app.js';
import type { Database } from '../../db/client.js';
import * as authorization from './authorization.js';

async function discover(access: 'public' | 'guest' | 'signed-in') {
  const study = access !== 'public';
  const path = study ? '/api/mcp/study' : '/api/mcp';
  const app = createApp({ db: {} as Database, demo: { ttlHours: 24 }, tutorProvider: null });
  // Only the identity lookup needs PostgreSQL. Let the route assemble the whole registry.
  const identity = vi.spyOn(authorization, 'studyIdentity').mockResolvedValue({
    id: 'learner',
    timeZone: 'UTC',
    author: access === 'signed-in',
    grant: 'grant',
    clientName: 'discovery-test',
    publishedCourseIds: [],
  });
  const client = new Client({ name: 'discovery-test', version: '1.0' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(path, 'http://localhost'), {
        fetch: async (input, init) => app.fetch(new Request(input, init)),
      }),
    );
    const list = await client.listTools();
    return { list, instructions: client.getInstructions() ?? '' };
  } finally {
    identity.mockRestore();
    await client.close();
  }
}

const widgets = new Map([
  ['start_lesson_quiz', 'ui://open-academy/quiz.html'],
  ['next_activity', 'ui://open-academy/review.html'],
  ['study_progress', 'ui://open-academy/progress.html'],
]);

function checkDiscovery(
  { list, instructions }: Awaited<ReturnType<typeof discover>>,
  names: readonly string[],
  study: boolean,
) {
  expect(list.tools.map(({ name }) => name).sort()).toEqual(names);
  for (const { name, description, _meta } of list.tools) {
    expect(description?.trim(), name).toBeTruthy();
    expect(_meta?.securitySchemes, name).toEqual(
      study ? [{ type: 'oauth2', scopes: ['study'] }] : [{ type: 'noauth' }],
    );
    const uri = widgets.get(name);
    expect(_meta?.ui, name).toEqual(uri ? { resourceUri: uri } : undefined);
    expect(_meta?.['ui/resourceUri'], name).toBe(uri);
  }
  // UTF-8 bytes of the compact tools/list result (excluding JSON-RPC framing),
  // the tools array alone for comparison with audit dumps, and the raw instructions.
  return {
    result: Buffer.byteLength(JSON.stringify(list)),
    tools: Buffer.byteLength(JSON.stringify(list.tools)),
    instructions: Buffer.byteLength(instructions),
  };
}

test('/api/mcp advertises the seven public tools without authentication', async () => {
  expect(checkDiscovery(await discover('public'), publicToolNames, false)).toEqual({
    result: 10_877,
    tools: 10_867,
    instructions: 2_455,
  });
});

test('/api/mcp/study advertises the same 65 tools and instructions to guests and accounts', async () => {
  const guest = await discover('guest');
  const account = await discover('signed-in');
  expect(account).toEqual(guest);
  expect(checkDiscovery(guest, studyToolNames, true)).toEqual({
    result: 99_479,
    tools: 99_469,
    instructions: 12_033,
  });
});

test('offline routing cases reference only tools in the study registry', async () => {
  const { list } = await discover('signed-in');
  const names = new Set(list.tools.map(({ name }) => name));
  const ids = new Set<string>();
  expect(toolSelectionEvals.length).toBeGreaterThan(0);
  for (const { id, prompt, expectedTools, forbiddenTools = [], note } of toolSelectionEvals) {
    expect(id.trim()).toBeTruthy();
    expect(ids.has(id), id).toBe(false);
    ids.add(id);
    expect(prompt.trim(), id).toBeTruthy();
    expect(note.trim(), id).toBeTruthy();
    const references = [...expectedTools, ...forbiddenTools];
    expect(new Set(references).size, id).toBe(references.length);
    for (const name of references) expect(names, id).toContain(name);
  }
});
