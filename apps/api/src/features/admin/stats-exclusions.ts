import { inArray, isNull, notInArray, or, type SQLWrapper, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { users } from '../../db/schema.js';

function entries(values: string[] = []) {
  return values.flatMap((value) => value.split(',').map((part) => part.trim().toLowerCase()));
}

export function statsExclusions(db: Database, emails?: string[], ids?: string[]) {
  const addresses = z.array(z.email().max(254)).max(50).safeParse(entries(emails));
  const userIds = z.array(z.guid()).max(50).safeParse(entries(ids));
  if (!addresses.success) return { error: 'Supply up to 50 valid emails in excludeEmails.' };
  if (!userIds.success) return { error: 'Supply up to 50 valid UUIDs in excludeUserIds.' };

  const excluded =
    addresses.data.length || userIds.data.length
      ? db
          .select({ id: users.id })
          .from(users)
          .where(
            or(
              inArray(users.id, userIds.data),
              inArray(sql`lower(${users.email})`, addresses.data),
            ),
          )
      : undefined;
  return {
    include: (column: SQLWrapper) =>
      excluded ? or(isNull(column), notInArray(column, excluded)) : undefined,
  };
}
