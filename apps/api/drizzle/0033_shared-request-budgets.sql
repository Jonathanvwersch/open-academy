CREATE TABLE "request_budgets" (
	"key" text PRIMARY KEY NOT NULL,
	"renew_at" timestamp with time zone NOT NULL,
	"count" integer NOT NULL
);
