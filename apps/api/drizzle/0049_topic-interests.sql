CREATE TABLE "topic_interests" (
	"user_id" uuid NOT NULL,
	"topic_key" text NOT NULL,
	"topic" text NOT NULL,
	"searched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "topic_interests_user_id_topic_key_pk" PRIMARY KEY("user_id","topic_key")
);
--> statement-breakpoint
ALTER TABLE "topic_interests" ADD CONSTRAINT "topic_interests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;