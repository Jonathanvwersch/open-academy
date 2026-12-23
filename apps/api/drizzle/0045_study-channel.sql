ALTER TABLE "study_sessions" ADD COLUMN "channel" text CHECK ("channel" IN ('mcp', 'web'));
