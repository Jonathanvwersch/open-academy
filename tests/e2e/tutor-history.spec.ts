import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { tutorMessages, tutorThreads, users } from '../../apps/api/src/db/schema.js';

test('restores a chat outside the first page and loads earlier messages and chats', async ({
  page,
}) => {
  const db = createDb(env.TEST_DATABASE_URL);
  const userId = randomUUID();
  const ids = Array.from({ length: 43 }, () => randomUUID()).sort();
  const oldest = ids[0];
  try {
    await db
      .insert(users)
      .values({ id: userId, displayName: 'History reader', createdAt: new Date(0) });
    const stamp = new Date('2026-01-01T12:00:00Z');
    await db
      .insert(tutorThreads)
      .values(ids.map((id) => ({ id, userId, title: id, createdAt: stamp, updatedAt: stamp })));
    await db
      .insert(tutorMessages)
      .values(
        ids.map((id) => ({ userId, threadId: id, role: 'user', content: `Question from ${id}` })),
      );
    await db.insert(tutorMessages).values(
      Array.from({ length: 42 }, (_, index) => ({
        userId,
        threadId: oldest,
        role: 'assistant',
        content: `Reply number ${index}`,
      })),
    );
    await page.addInitScript((id) => {
      localStorage.setItem('academy.tutor.thread', id);
      localStorage.setItem('academy.tutor.open', 'true');
    }, oldest);
    await page.goto('/courses/fixture-course');
    const tutor = page.getByRole('complementary', { name: 'Tutor' });
    await expect(tutor.getByText('Reply number 41', { exact: true })).toBeVisible();
    await expect(tutor.getByTestId('tutor-assistant-message')).toHaveCount(40);
    await tutor.getByRole('button', { name: 'Load older messages' }).click();
    await expect(tutor.getByTestId('tutor-assistant-message')).toHaveCount(42);
    await expect(tutor.getByTestId('tutor-user-message')).toContainText(`Question from ${oldest}`);
    await tutor.getByRole('button', { name: 'Chats', exact: true }).click();
    await expect(tutor.getByTestId(`tutor-thread-${oldest}`)).toHaveCount(0);
    await tutor.getByRole('button', { name: 'Load older chats' }).click();
    await expect(tutor.getByTestId(`tutor-thread-${oldest}`)).toHaveCount(1);
    await expect(tutor.getByRole('button', { name: 'Load older chats' })).toHaveCount(0);
  } finally {
    await db.delete(users).where(eq(users.id, userId));
    await db.$client.end();
  }
});
