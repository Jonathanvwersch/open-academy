import type { ContentIndex } from '@open-academy/engine';
import { createEngine } from '@open-academy/engine';
import type { Database } from '../db/client.js';
import { drizzleLearnerStore } from '../db/learner-store.js';

export function fsrsFuzzEnabled(): boolean {
  return process.env.NODE_ENV !== 'test';
}

export function createApiEngine(input: {
  channel: 'mcp' | 'web';
  db: Database;
  content: () => Promise<ContentIndex>;
  tutorEnabled: boolean;
}) {
  return createEngine({
    content: input.content,
    store: drizzleLearnerStore(input.db, { channel: input.channel }),
    fsrsFuzz: fsrsFuzzEnabled(),
    tutorEnabled: input.tutorEnabled,
  });
}
