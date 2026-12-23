ALTER TABLE "study_sessions" ADD COLUMN IF NOT EXISTS "channel" text CHECK ("channel" IN ('mcp', 'web'));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "study_sessions_started_at_idx" ON "study_sessions" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "session_activities_completed_at_idx" ON "session_activities" USING btree ("completed_at") WHERE "status" = 'completed';
