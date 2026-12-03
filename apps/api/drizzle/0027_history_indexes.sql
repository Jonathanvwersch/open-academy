DROP INDEX "paper_progress_user_paper_unique";--> statement-breakpoint
ALTER TABLE "project_submissions" ADD COLUMN "seq" bigint NOT NULL GENERATED ALWAYS AS IDENTITY (sequence name "project_submissions_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1);--> statement-breakpoint
CREATE INDEX "project_submissions_latest_idx" ON "project_submissions" USING btree ("user_id","project_id","created_at" DESC NULLS LAST,"seq" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "tutor_messages_thread_seq_idx" ON "tutor_messages" USING btree ("thread_id","seq");