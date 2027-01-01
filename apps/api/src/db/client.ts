import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

export function createDb(url: string) {
  const client = process.env.VERCEL
    ? postgres(url, {
        max: 1,
        prepare: false,
        connect_timeout: 10,
        idle_timeout: 20,
        queue_timeout: 10,
        query_timeout: 20,
      })
    : postgres(url);
  return drizzle(client, { schema });
}

export type Database = ReturnType<typeof createDb>;

export async function probeDatabase(db: Database): Promise<boolean> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
      controller.abort();
    }, 4_000);
  });
  try {
    // Cancel queued work, but don't wait for cancellation or a late driver rejection.
    const query = db.$client`select 1`.signal(controller.signal);
    return await Promise.race([query.then(() => true), deadline]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
