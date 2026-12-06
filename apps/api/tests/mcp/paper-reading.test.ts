import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { paperFiles } from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('the connected study client can read an exact PDF page without opening it in a browser first', async () => {
  const paperId = `mcp-paper-${randomUUID()}`;
  const bytes = await readFile(
    repositoryPath('tests', 'fixtures', 'papers', 'fixture-paper-one.pdf'),
  );
  const fetch = vi.fn(async () => bytes);
  const content = await loadContent('tests/fixtures/content');
  const fixture = content.papersById.get('fixture-paper-one');
  if (!fixture) throw new Error('Missing paper fixture');
  content.papersById.set(paperId, { ...fixture, id: paperId });
  const app = createApp({
    db,
    content,
    demo: { ttlHours: 24 },
    paperFetcher: { fetch },
    tutorProvider: null,
  });
  const session = await connect(app);
  const client = await session.open();
  try {
    const paper = await data(client, 'read_paper', { paperId });
    expect(paper.paper.id).toBe(paperId);
    expect(fetch).not.toHaveBeenCalled();

    const page = await data(client, 'read_paper_page', { paperId, page: 2 });
    expect(page).toMatchObject({
      paperId,
      page: 2,
      text: expect.stringContaining('Fixture page two'),
      truncated: false,
    });
    expect(page.text).not.toContain('Fixture page three');
    expect(await data(client, 'read_paper_page', { paperId, page: 2 })).toEqual(page);
    const pdf = await app.request(`/api/papers/${paperId}/pdf`, {
      headers: { cookie: session.browser },
    });
    expect(pdf.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);

    for (const args of [
      { paperId, page: 10_000 },
      { paperId: 'missing-paper', page: 1 },
    ]) {
      expect((await call(client, 'read_paper_page', args)).isError).toBe(true);
    }
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally {
    await client.close();
    await db.delete(paperFiles).where(eq(paperFiles.paperId, paperId));
  }
});
