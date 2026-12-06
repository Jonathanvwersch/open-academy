CREATE TABLE "study_memories" (
	"user_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"created_via" text NOT NULL,
	"note" jsonb NOT NULL,
	"feedback" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "study_memories_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "study_memories_feedback_valid" CHECK ("study_memories"."feedback" in ('helpful', 'unhelpful'))
);
--> statement-breakpoint
CREATE TABLE "tutoring_overrides" (
	"user_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"session_id" uuid,
	"expires_at" timestamp with time zone,
	"sequence" bigserial NOT NULL,
	"preferences" jsonb NOT NULL,
	CONSTRAINT "tutoring_overrides_user_id_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "tutoring_override_has_end" CHECK ("tutoring_overrides"."session_id" is not null or "tutoring_overrides"."expires_at" is not null)
);
--> statement-breakpoint
CREATE TABLE "tutoring_review_pauses" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "tutoring_review_pause_expires_after_creation" CHECK ("tutoring_review_pauses"."expires_at" > "tutoring_review_pauses"."created_at")
);
--> statement-breakpoint
ALTER TABLE "study_memories" ADD CONSTRAINT "study_memories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutoring_overrides" ADD CONSTRAINT "tutoring_overrides_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutoring_overrides" ADD CONSTRAINT "tutoring_overrides_session_id_study_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."study_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutoring_review_pauses" ADD CONSTRAINT "tutoring_review_pauses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "study_memories_by_learner_recent" ON "study_memories" USING btree ("user_id","updated_at" DESC NULLS LAST);