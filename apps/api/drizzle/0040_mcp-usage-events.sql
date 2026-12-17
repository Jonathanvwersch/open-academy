CREATE TABLE "mcp_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"endpoint" text NOT NULL,
	"rpc_method" text,
	"tool_name" text,
	"user_id" uuid,
	"grant_id" uuid,
	"client_name" text,
	"user_agent" text,
	"status" integer NOT NULL,
	"is_error" boolean DEFAULT false NOT NULL,
	"duration_ms" integer,
	CONSTRAINT "mcp_events_endpoint_check" CHECK ("mcp_events"."endpoint" in ('public', 'study'))
);
--> statement-breakpoint
ALTER TABLE "mcp_grants" ADD COLUMN "created_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "mcp_grants" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "mcp_events" ADD CONSTRAINT "mcp_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_events" ADD CONSTRAINT "mcp_events_grant_id_mcp_grants_id_fk" FOREIGN KEY ("grant_id") REFERENCES "public"."mcp_grants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mcp_events_created_at_idx" ON "mcp_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "mcp_events_user_idx" ON "mcp_events" USING btree ("user_id");