CREATE TABLE "marketing_leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"first_name" text,
	"token" text NOT NULL,
	"confirmed_at" timestamp with time zone,
	"opted_in_at" timestamp with time zone,
	"unsubscribed_at" timestamp with time zone,
	"series" text,
	"step" integer DEFAULT 0 NOT NULL,
	"next_email_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "marketing_leads_email_key" UNIQUE("email"),
	CONSTRAINT "marketing_leads_token_key" UNIQUE("token"),
	CONSTRAINT "marketing_leads_email_lower" CHECK ("marketing_leads"."email" = lower("marketing_leads"."email")),
	CONSTRAINT "marketing_leads_email_len" CHECK (char_length("marketing_leads"."email") between 1 and 254),
	CONSTRAINT "marketing_leads_first_name_len" CHECK (char_length("marketing_leads"."first_name") between 1 and 60),
	CONSTRAINT "marketing_leads_step_range" CHECK ("marketing_leads"."step" between 0 and 100),
	CONSTRAINT "marketing_leads_consent" CHECK ("marketing_leads"."next_email_at" is null or ("marketing_leads"."opted_in_at" is not null and "marketing_leads"."confirmed_at" is not null and "marketing_leads"."unsubscribed_at" is null))
);
--> statement-breakpoint
ALTER TABLE "marketing_leads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "marketing_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lead_id" uuid NOT NULL,
	"magnet" text NOT NULL,
	"token" text NOT NULL,
	"tips" boolean DEFAULT false NOT NULL,
	"source" text,
	"answers" jsonb,
	"opened_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "marketing_requests_token_key" UNIQUE("token"),
	CONSTRAINT "marketing_requests_magnet_len" CHECK (char_length("marketing_requests"."magnet") between 1 and 50),
	CONSTRAINT "marketing_requests_source_len" CHECK (char_length("marketing_requests"."source") between 1 and 100),
	CONSTRAINT "marketing_requests_answers_size" CHECK (char_length("marketing_requests"."answers"::text) <= 5000)
);
--> statement-breakpoint
ALTER TABLE "marketing_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "marketing_views" (
	"day" date NOT NULL,
	"magnet" text NOT NULL,
	"source" text DEFAULT '' NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "marketing_views_pkey" PRIMARY KEY("day","magnet","source"),
	CONSTRAINT "marketing_views_magnet_len" CHECK (char_length("marketing_views"."magnet") between 1 and 50),
	CONSTRAINT "marketing_views_source_len" CHECK (char_length("marketing_views"."source") between 0 and 100),
	CONSTRAINT "marketing_views_range" CHECK ("marketing_views"."views" between 0 and 100000000)
);
--> statement-breakpoint
ALTER TABLE "marketing_views" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "marketing_requests" ADD CONSTRAINT "marketing_requests_lead_id_marketing_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."marketing_leads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "marketing_leads_due_idx" ON "marketing_leads" USING btree ("next_email_at");--> statement-breakpoint
CREATE INDEX "marketing_requests_lead_idx" ON "marketing_requests" USING btree ("lead_id","created_at");--> statement-breakpoint
CREATE POLICY "ours_only" ON "marketing_leads" AS PERMISSIVE FOR ALL TO "builderos_app" USING (nullif(current_setting('app.org_id', true), '') is null) WITH CHECK (nullif(current_setting('app.org_id', true), '') is null);--> statement-breakpoint
CREATE POLICY "ours_only" ON "marketing_requests" AS PERMISSIVE FOR ALL TO "builderos_app" USING (nullif(current_setting('app.org_id', true), '') is null) WITH CHECK (nullif(current_setting('app.org_id', true), '') is null);--> statement-breakpoint
CREATE POLICY "ours_only" ON "marketing_views" AS PERMISSIVE FOR ALL TO "builderos_app" USING (nullif(current_setting('app.org_id', true), '') is null) WITH CHECK (nullif(current_setting('app.org_id', true), '') is null);--> statement-breakpoint
-- ── RLS applies to the owner too (see 0002) ──────────────────────────────────
ALTER TABLE "marketing_leads" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "marketing_requests" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "marketing_views" FORCE ROW LEVEL SECURITY;
