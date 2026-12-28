ALTER TABLE "review_items" ADD COLUMN "lemma" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "target" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "sentence" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "sentence_translation" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "accepted_answers" text[];--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "hint" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "reading" text;--> statement-breakpoint
ALTER TABLE "review_items" ADD COLUMN "grammar_tags" text[];