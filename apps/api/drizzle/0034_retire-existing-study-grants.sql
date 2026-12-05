-- Require fresh browser consent for previously linked accounts. Old grants do not record whether
-- consent was given before or after the guest profile was saved to a Google account.
DELETE FROM "mcp_codes" AS code
USING "users" AS learner
WHERE code."user_id" = learner."id" AND learner."google_subject" IS NOT NULL;
--> statement-breakpoint
DELETE FROM "mcp_grants" AS grant_row
USING "users" AS learner
WHERE grant_row."user_id" = learner."id" AND learner."google_subject" IS NOT NULL;
