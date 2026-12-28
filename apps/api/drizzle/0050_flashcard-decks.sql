CREATE TABLE "user_decks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"catalog_id" text,
	"custom_key" text,
	"title" text NOT NULL,
	"start_level" text,
	"current_level" text,
	"situation" text,
	"unlocked" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "deck_id" uuid;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "catalog_card_id" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "level" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "situation" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "card_type" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "mastered" boolean;--> statement-breakpoint
ALTER TABLE "user_decks" ADD CONSTRAINT "user_decks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "user_decks_catalog" ON "user_decks" USING btree ("user_id","catalog_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_decks_custom" ON "user_decks" USING btree ("user_id","custom_key");--> statement-breakpoint
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_deck_id_user_decks_id_fk" FOREIGN KEY ("deck_id") REFERENCES "public"."user_decks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "review_items_catalog_card" ON "review_items" USING btree ("deck_id","catalog_card_id");