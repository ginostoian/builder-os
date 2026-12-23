CREATE TYPE "public"."chase_kind" AS ENUM('call', 'message', 'promise', 'statement', 'letter');--> statement-breakpoint
CREATE TABLE "chase_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"kind" "chase_kind" NOT NULL,
	"body" text,
	"promised_on" date,
	"letter" jsonb,
	"reply_by" date,
	"member_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chase_log_body_len" CHECK (char_length("chase_log"."body") between 0 and 2000),
	CONSTRAINT "chase_log_promise" CHECK (("chase_log"."kind" = 'promise') = ("chase_log"."promised_on" is not null)),
	CONSTRAINT "chase_log_letter" CHECK (("chase_log"."kind" = 'letter') = ("chase_log"."letter" is not null and "chase_log"."reply_by" is not null))
);
--> statement-breakpoint
ALTER TABLE "chase_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "chase_log" ADD CONSTRAINT "chase_log_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chase_log" ADD CONSTRAINT "chase_log_client_fk" FOREIGN KEY ("org_id","client_id") REFERENCES "public"."clients"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chase_log" ADD CONSTRAINT "chase_log_member_fk" FOREIGN KEY ("org_id","member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chase_log_client_idx" ON "chase_log" USING btree ("org_id","client_id","created_at");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "chase_log" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("chase_log"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("chase_log"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
ALTER TABLE "chase_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- What was sent and promised is a record: written once, never edited or deleted by the app.
REVOKE UPDATE, DELETE ON "chase_log" FROM builderos_app;
