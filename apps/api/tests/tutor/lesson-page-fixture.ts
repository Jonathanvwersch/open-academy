import { createApp } from '../../src/app.js';
import { loadContent } from '../../src/content/load.js';
import type { Database } from '../../src/db/client.js';
import type { TutorProvider } from '../../src/features/tutor/provider.js';

export async function lessonPageFixture(
  db: Database,
  tutorProvider: TutorProvider,
  headers: Record<string, string>,
) {
  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, tutorProvider });
  const post = (path: string, body: Record<string, unknown>) =>
    app.request(`/api${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  return { content, post };
}
