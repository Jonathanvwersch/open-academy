ALTER TABLE course_drafts ADD COLUMN study_start jsonb;
--> statement-breakpoint
UPDATE course_drafts SET study_start = coalesce(document->'series', '{}'::jsonb)
WHERE kind = 'lesson' AND attempts = 0;
--> statement-breakpoint
ALTER TABLE user_decks ADD COLUMN authoring_only boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE course_enrollments ADD COLUMN study_start jsonb;
