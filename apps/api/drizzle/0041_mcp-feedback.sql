CREATE TABLE "mcp_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"endpoint" text NOT NULL,
	"user_id" uuid,
	"grant_id" uuid,
	"client_name" text,
	"kind" text NOT NULL,
	"source" text NOT NULL,
	"severity" text,
	"summary" text NOT NULL,
	"details" text,
	"user_quote" text,
	"tool_name" text,
	"lesson_id" text,
	"course_id" text,
	"dedupe_hash" text NOT NULL,
	CONSTRAINT "mcp_feedback_endpoint_check" CHECK ("mcp_feedback"."endpoint" in ('public', 'study')),
	CONSTRAINT "mcp_feedback_kind_check" CHECK ("mcp_feedback"."kind" in ('bug', 'friction', 'feature_request', 'confusion', 'content_issue', 'praise', 'other')),
	CONSTRAINT "mcp_feedback_source_check" CHECK ("mcp_feedback"."source" in ('explicit', 'observed_friction')),
	CONSTRAINT "mcp_feedback_severity_check" CHECK ("mcp_feedback"."severity" IS NULL OR "mcp_feedback"."severity" in ('minor', 'major', 'blocking'))
);
--> statement-breakpoint
ALTER TABLE "mcp_feedback" ADD CONSTRAINT "mcp_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_feedback" ADD CONSTRAINT "mcp_feedback_grant_id_mcp_grants_id_fk" FOREIGN KEY ("grant_id") REFERENCES "public"."mcp_grants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mcp_feedback_created_at_idx" ON "mcp_feedback" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "mcp_feedback_user_idx" ON "mcp_feedback" USING btree ("user_id");