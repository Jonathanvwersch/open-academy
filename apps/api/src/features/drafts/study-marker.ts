import { type SQLWrapper, sql } from 'drizzle-orm';

// Replace the metadata while retaining the current preference when the caller omits it.
// The right-hand JSON wins for both explicit true and explicit false.
export function updatedMarker(column: SQLWrapper, metadata: object) {
  return sql`jsonb_strip_nulls(jsonb_build_object('authoringOnly', ${column}->'authoringOnly'))
    || ${JSON.stringify(metadata)}::jsonb`;
}
