import { sql } from 'drizzle-orm';
import type { Database } from './client.js';
import { requestBudgets } from './request-budget-schema.js';

export async function requestBudget(
  db: Database,
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  const now = sql`statement_timestamp()`;
  const renewAt = sql`${now} + ${windowMs}::integer * interval '1 millisecond'`;
  const expired = sql`${requestBudgets.renewAt} <= ${now}`;
  const rows = await db
    .insert(requestBudgets)
    .values({ key, renewAt, count: 1 })
    .onConflictDoUpdate({
      target: requestBudgets.key,
      set: {
        count: sql`case when ${expired} then 1 else ${requestBudgets.count} + 1 end`,
        renewAt: sql`case when ${expired} then ${renewAt} else ${requestBudgets.renewAt} end`,
      },
      setWhere: sql`${expired} or ${requestBudgets.count} < ${limit}`,
    })
    .returning({ key: requestBudgets.key });
  return rows.length > 0;
}
