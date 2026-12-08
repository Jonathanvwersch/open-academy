-- Preserve unknown creation dates on existing lessons and course drafts.
ALTER TABLE "course_drafts" ADD COLUMN "created_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "course_drafts" ALTER COLUMN "created_at" SET DEFAULT now();
