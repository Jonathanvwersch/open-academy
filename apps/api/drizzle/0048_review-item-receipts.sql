CREATE TABLE "review_item_receipts" (
	"user_id" uuid NOT NULL,
	"creation_id" uuid NOT NULL,
	"digest" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	CONSTRAINT "review_item_receipts_user_id_creation_id_pk" PRIMARY KEY("user_id","creation_id")
);
--> statement-breakpoint
ALTER TABLE "review_item_receipts" ADD CONSTRAINT "review_item_receipts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;