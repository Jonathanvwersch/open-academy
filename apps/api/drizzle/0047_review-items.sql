CREATE TABLE "review_items" (
	"card_id" uuid PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"prompt" text NOT NULL,
	"answer" text NOT NULL,
	"explanation" text,
	"topic" text,
	"diagnostic_id" uuid,
	"skill_id" text
);
--> statement-breakpoint
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_card_id_review_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."review_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_diagnostic_id_diagnostic_runs_id_fk" FOREIGN KEY ("diagnostic_id") REFERENCES "public"."diagnostic_runs"("id") ON DELETE set null ON UPDATE no action;