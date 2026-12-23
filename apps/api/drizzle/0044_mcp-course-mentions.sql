CREATE TABLE "mcp_course_mentions" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "course_key" text NOT NULL,
  PRIMARY KEY ("user_id", "course_key")
);
--> statement-breakpoint
-- Existing authors and returning learners have already passed the introduction.
INSERT INTO "mcp_course_mentions" ("user_id", "course_key")
SELECT d.user_id, 'draft/' || d.id
FROM course_drafts d JOIN course_releases r ON r.draft_id = d.id
UNION
SELECT s.user_id, regexp_replace(a.reason->>'courseId', '^published-([0-9a-f-]{36})-[0-9]+--.*$', 'draft/\1')
FROM session_activities a JOIN study_sessions s ON s.id = a.session_id
WHERE a.reason->>'courseId' IS NOT NULL AND a.status IN ('in_progress', 'completed');
