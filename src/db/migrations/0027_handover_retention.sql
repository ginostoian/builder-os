CREATE TYPE "public"."snag_status" AS ENUM('open', 'fixed');--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'snag_added';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'handover_signed';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'retention_due';--> statement-breakpoint
CREATE TABLE "project_handovers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"note" text,
	"requested_by_member_id" uuid,
	"withdrawn_at" timestamp with time zone,
	"snapshot" jsonb,
	"content_hash" text,
	"full_name" text,
	"signature" text,
	"signed_at" timestamp with time zone,
	"ip" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_handovers_note_len" CHECK (char_length("project_handovers"."note") between 0 and 2000),
	CONSTRAINT "project_handovers_full_name_len" CHECK (char_length("project_handovers"."full_name") between 1 and 200),
	CONSTRAINT "project_handovers_signature_len" CHECK (char_length("project_handovers"."signature") between 1 and 200),
	CONSTRAINT "project_handovers_ip_len" CHECK (char_length("project_handovers"."ip") between 0 and 64),
	CONSTRAINT "project_handovers_user_agent_len" CHECK (char_length("project_handovers"."user_agent") between 0 and 500),
	CONSTRAINT "project_handovers_signed_complete" CHECK (("project_handovers"."signed_at" is null and "project_handovers"."signature" is null and "project_handovers"."snapshot" is null) or ("project_handovers"."withdrawn_at" is null and "project_handovers"."full_name" is not null and "project_handovers"."signature" is not null and "project_handovers"."content_hash" is not null and jsonb_typeof("project_handovers"."snapshot") = 'object'))
);
--> statement-breakpoint
ALTER TABLE "project_handovers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "project_snags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"title" text NOT NULL,
	"location" text,
	"status" "snag_status" DEFAULT 'open' NOT NULL,
	"photos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"worker_id" uuid,
	"raised_by" text DEFAULT 'team' NOT NULL,
	"raised_by_member_id" uuid,
	"fixed_by_member_id" uuid,
	"fixed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_snags_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "project_snags_title_len" CHECK (char_length("project_snags"."title") between 1 and 300),
	CONSTRAINT "project_snags_location_len" CHECK (char_length("project_snags"."location") between 1 and 200),
	CONSTRAINT "project_snags_raised_by" CHECK ("project_snags"."raised_by" in ('team', 'client')),
	CONSTRAINT "project_snags_fixed_has_time" CHECK (("project_snags"."status" = 'fixed') = ("project_snags"."fixed_at" is not null)),
	CONSTRAINT "project_snags_photos_array" CHECK (jsonb_typeof("project_snags"."photos") = 'array' and jsonb_array_length("project_snags"."photos") <= 8)
);
--> statement-breakpoint
ALTER TABLE "project_snags" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "retentions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"quote_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"rate_bps" integer NOT NULL,
	"net_pence" integer NOT NULL,
	"vat_pence" integer NOT NULL,
	"total_pence" integer NOT NULL,
	"reverse_charge_vat_pence" integer DEFAULT 0 NOT NULL,
	"release_on" date NOT NULL,
	"released_invoice_id" uuid,
	"reminded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "retentions_rate_range" CHECK ("retentions"."rate_bps" between 1 and 10000),
	CONSTRAINT "retentions_amounts" CHECK ("retentions"."net_pence" > 0 and "retentions"."vat_pence" >= 0 and "retentions"."net_pence" + "retentions"."vat_pence" = "retentions"."total_pence" and "retentions"."reverse_charge_vat_pence" >= 0)
);
--> statement-breakpoint
ALTER TABLE "retentions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "project_handovers" ADD CONSTRAINT "project_handovers_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_handovers" ADD CONSTRAINT "project_handovers_project_fk" FOREIGN KEY ("org_id","project_id") REFERENCES "public"."projects"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_handovers" ADD CONSTRAINT "project_handovers_client_fk" FOREIGN KEY ("org_id","client_id") REFERENCES "public"."clients"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_handovers" ADD CONSTRAINT "project_handovers_member_fk" FOREIGN KEY ("org_id","requested_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_snags" ADD CONSTRAINT "project_snags_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_snags" ADD CONSTRAINT "project_snags_project_fk" FOREIGN KEY ("org_id","project_id") REFERENCES "public"."projects"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_snags" ADD CONSTRAINT "project_snags_worker_fk" FOREIGN KEY ("org_id","worker_id") REFERENCES "public"."workers"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_snags" ADD CONSTRAINT "project_snags_raised_by_fk" FOREIGN KEY ("org_id","raised_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_snags" ADD CONSTRAINT "project_snags_fixed_by_fk" FOREIGN KEY ("org_id","fixed_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retentions" ADD CONSTRAINT "retentions_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retentions" ADD CONSTRAINT "retentions_quote_fk" FOREIGN KEY ("org_id","quote_id") REFERENCES "public"."quotes"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retentions" ADD CONSTRAINT "retentions_invoice_fk" FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retentions" ADD CONSTRAINT "retentions_released_invoice_fk" FOREIGN KEY ("org_id","released_invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "project_handovers_one_live" ON "project_handovers" USING btree ("org_id","project_id") WHERE "project_handovers"."withdrawn_at" is null;--> statement-breakpoint
CREATE INDEX "project_snags_project_idx" ON "project_snags" USING btree ("org_id","project_id","status");--> statement-breakpoint
CREATE INDEX "retentions_quote_idx" ON "retentions" USING btree ("org_id","quote_id");--> statement-breakpoint
CREATE INDEX "retentions_release_idx" ON "retentions" USING btree ("org_id","release_on");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "project_handovers" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("project_handovers"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("project_handovers"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "project_snags" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("project_snags"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("project_snags"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "retentions" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("retentions"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("retentions"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "retention_lookup" ON "retentions" AS PERMISSIVE FOR SELECT TO "builderos_lookup" USING (true);--> statement-breakpoint
-- ── RLS applies to the owner too (see 0002) ──────────────────────────────────
ALTER TABLE "project_snags" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "project_handovers" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "retentions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- ── Records, not drafts ──────────────────────────────────────────────────────
-- A sign-off is evidence and retention is money owed: neither can be deleted by the app, and only these
-- columns can change.
REVOKE UPDATE, DELETE ON project_handovers FROM builderos_app;--> statement-breakpoint
GRANT UPDATE (withdrawn_at, snapshot, content_hash, full_name, signature, signed_at, ip, user_agent, updated_at) ON project_handovers TO builderos_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON retentions FROM builderos_app;--> statement-breakpoint
GRANT UPDATE (release_on, released_invoice_id, reminded_at, updated_at) ON retentions TO builderos_app;--> statement-breakpoint
-- ── The daily run ────────────────────────────────────────────────────────────
-- Companies with retention due by a date that nobody has been told about. Ids only.
GRANT SELECT (org_id, release_on, reminded_at) ON retentions TO builderos_lookup;--> statement-breakpoint
CREATE FUNCTION app_orgs_with_due_retentions(p_until date)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT DISTINCT r.org_id FROM public.retentions r JOIN public.organizations o ON o.id = r.org_id WHERE r.release_on <= p_until AND r.reminded_at IS NULL AND o.deleted_at IS NULL
$$;--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO builderos_lookup;--> statement-breakpoint
ALTER FUNCTION app_orgs_with_due_retentions(date) OWNER TO builderos_lookup;--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM builderos_lookup;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_orgs_with_due_retentions(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_orgs_with_due_retentions(date) TO builderos_app;
