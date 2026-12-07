import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { deserialize } from 'node:v8';
import { loadContentFromDirectory } from '../load.js';
import type { ContentIndex } from '../types.js';

const authoredDirectory = fileURLToPath(new URL('../../../../../content', import.meta.url));
const snapshots = new Map<string, Promise<Buffer>>();

export async function loadAuthoredContentFixture(): Promise<ContentIndex> {
  const snapshot = process.env.ACADEMY_CI_AUTHORED_FIXTURE;
  if (!snapshot) return loadContentFromDirectory(authoredDirectory);

  let bytes = snapshots.get(snapshot);
  if (!bytes) {
    bytes = readFile(snapshot);
    snapshots.set(snapshot, bytes);
  }
  // Each consumer receives its own mutable index, even when the bytes are shared.
  return deserialize(await bytes) as ContentIndex;
}
