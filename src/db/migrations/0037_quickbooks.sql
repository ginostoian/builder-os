CREATE TYPE "public"."qbo_job_status" AS ENUM('pending', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "public"."qbo_link_kind" AS ENUM('customer', 'invoice', 'payment', 'job');--> statement-breakpoint
CREATE TYPE "public"."qbo_status" AS ENUM('active', 'reconnect');--> statement-breakpoint
CREATE TABLE "qbo_connections" (
	"org_id" uuid PRIMARY KEY NOT NULL,
	"realm_id" text NOT NULL,
	"company_name" text NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text NOT NULL,
	"access_expires_at" timestamp with time zone NOT NULL,
	"status" "qbo_status" DEFAULT 'active' NOT NULL,
	"settings" jsonb,
	"vat_registered" boolean DEFAULT true NOT NULL,
	"last_error" text,
	"last_synced_at" timestamp with time zone,
	"connected_by_member_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qbo_connections_realm_key" UNIQUE("realm_id"),
	CONSTRAINT "qbo_connections_company_name_len" CHECK (char_length("qbo_connections"."company_name") between 1 and 200),
	CONSTRAINT "qbo_connections_last_error_len" CHECK (char_length("qbo_connections"."last_error") between 0 and 1000),
	CONSTRAINT "qbo_connections_settings_object" CHECK ("qbo_connections"."settings" is null or jsonb_typeof("qbo_connections"."settings") = 'object')
);
--> statement-breakpoint
ALTER TABLE "qbo_connections" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "qbo_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"status" "qbo_job_status" DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"run_after" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qbo_jobs_attempts_range" CHECK ("qbo_jobs"."attempts" between 0 and 1000),
	CONSTRAINT "qbo_jobs_last_error_len" CHECK (char_length("qbo_jobs"."last_error") between 0 and 1000)
);
--> statement-breakpoint
ALTER TABLE "qbo_jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "qbo_links" (
	"org_id" uuid NOT NULL,
	"kind" "qbo_link_kind" NOT NULL,
	"local_id" uuid NOT NULL,
	"qbo_id" text NOT NULL,
	"realm_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qbo_links_pkey" PRIMARY KEY("org_id","kind","local_id")
);
--> statement-breakpoint
ALTER TABLE "qbo_links" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "qbo_connections" ADD CONSTRAINT "qbo_connections_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qbo_connections" ADD CONSTRAINT "qbo_connections_member_fk" FOREIGN KEY ("org_id","connected_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qbo_jobs" ADD CONSTRAINT "qbo_jobs_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qbo_jobs" ADD CONSTRAINT "qbo_jobs_invoice_fk" FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qbo_links" ADD CONSTRAINT "qbo_links_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "qbo_jobs_one_open" ON "qbo_jobs" USING btree ("org_id","invoice_id") WHERE "qbo_jobs"."status" <> 'done';--> statement-breakpoint
CREATE INDEX "qbo_jobs_due_idx" ON "qbo_jobs" USING btree ("status","run_after");--> statement-breakpoint
CREATE INDEX "qbo_jobs_org_idx" ON "qbo_jobs" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE INDEX "qbo_links_qbo_idx" ON "qbo_links" USING btree ("org_id","kind","qbo_id");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "qbo_connections" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("qbo_connections"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("qbo_connections"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "qbo_connections" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "qbo_lookup" ON "qbo_connections" AS PERMISSIVE FOR SELECT TO "builderos_lookup" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "qbo_jobs" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("qbo_jobs"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("qbo_jobs"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "qbo_jobs_lookup" ON "qbo_jobs" AS PERMISSIVE FOR SELECT TO "builderos_lookup" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "qbo_links" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("qbo_links"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("qbo_links"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));
--> statement-breakpoint
-- ── RLS applies to the owner too (see 0002) ──────────────────────────────────
ALTER TABLE "qbo_connections" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "qbo_links" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "qbo_jobs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- ── Lookups with no session ──────────────────────────────────────────────────
-- A QuickBooks webhook names the QuickBooks company, not ours; the scheduled run needs the companies with
-- QuickBooks work due. Each returns company ids and nothing else; the work then runs inside that tenant.
GRANT SELECT (org_id, realm_id) ON qbo_connections TO builderos_lookup;--> statement-breakpoint
GRANT SELECT (org_id, status, run_after) ON qbo_jobs TO builderos_lookup;--> statement-breakpoint
CREATE FUNCTION app_qbo_org_by_realm(p_realm text)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT c.org_id FROM public.qbo_connections c JOIN public.organizations o ON o.id = c.org_id WHERE c.realm_id = p_realm AND o.deleted_at IS NULL
$$;--> statement-breakpoint
CREATE FUNCTION app_orgs_with_due_qbo_jobs(p_now timestamptz)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT DISTINCT j.org_id FROM public.qbo_jobs j JOIN public.organizations o ON o.id = j.org_id WHERE j.status = 'pending' AND j.run_after <= p_now AND o.deleted_at IS NULL
$$;--> statement-breakpoint
CREATE FUNCTION app_orgs_with_qbo()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT c.org_id FROM public.qbo_connections c JOIN public.organizations o ON o.id = c.org_id WHERE o.deleted_at IS NULL
$$;--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO builderos_lookup;--> statement-breakpoint
ALTER FUNCTION app_qbo_org_by_realm(text) OWNER TO builderos_lookup;--> statement-breakpoint
ALTER FUNCTION app_orgs_with_qbo() OWNER TO builderos_lookup;--> statement-breakpoint
ALTER FUNCTION app_orgs_with_due_qbo_jobs(timestamptz) OWNER TO builderos_lookup;--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM builderos_lookup;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_qbo_org_by_realm(text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_orgs_with_qbo() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_orgs_with_qbo() TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_orgs_with_due_qbo_jobs(timestamptz) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_qbo_org_by_realm(text) TO builderos_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_orgs_with_due_qbo_jobs(timestamptz) TO builderos_app;--> statement-breakpoint
-- ── Counted on the owner admin's Usage page ─────────────────────────────────
GRANT SELECT (org_id, created_at) ON qbo_connections TO builderos_metrics;--> statement-breakpoint
DROP FUNCTION app_platform_feature_use(date);--> statement-breakpoint
CREATE FUNCTION app_platform_feature_use(p_today date)
RETURNS TABLE (org_id uuid, use text, total integer, last_30 integer, first_at timestamptz, last_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT e.org_id, e.use, count(*)::int, count(*) FILTER (WHERE e.at > p_today - 30)::int, min(e.at), max(e.at)
  FROM (
    SELECT t.org_id, 'client'::text AS use, t.created_at AS at FROM public.clients t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.id)
    UNION ALL SELECT t.org_id, 'service'::text AS use, t.created_at AS at FROM public.services t WHERE t.kind = 'service' AND NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.id)
    UNION ALL SELECT t.org_id, 'bundle'::text AS use, t.created_at AS at FROM public.services t WHERE t.kind = 'bundle' AND NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.id)
    UNION ALL SELECT t.org_id, 'floor_plan'::text AS use, t.created_at AS at FROM public.floor_plans t WHERE NOT t.is_template
    UNION ALL SELECT t.org_id, 'quote'::text AS use, t.created_at AS at FROM public.quotes t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.id)
    UNION ALL SELECT t.org_id, 'quote_sent'::text AS use, t.sent_at AS at FROM public.quote_versions t WHERE t.version_no = 1 AND NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.quote_id)
    UNION ALL SELECT t.org_id, 'quote_viewed'::text AS use, t.created_at AS at FROM public.quote_events t WHERE t.kind = 'viewed' AND NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.quote_id)
    UNION ALL SELECT t.org_id, 'quote_accepted'::text AS use, t.created_at AS at FROM public.quote_decisions t WHERE t.decision = 'accepted' AND NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.quote_id)
    UNION ALL SELECT t.org_id, 'variation'::text AS use, t.created_at AS at FROM public.variations t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.quote_id)
    UNION ALL SELECT t.org_id, 'invoice'::text AS use, t.created_at AS at FROM public.invoices t WHERE NOT t.is_sample
    UNION ALL SELECT t.org_id, 'invoice_paid'::text AS use, t.paid_on::timestamptz AS at FROM public.invoices t WHERE NOT t.is_sample AND t.status = 'paid' AND t.paid_on IS NOT NULL
    UNION ALL SELECT t.org_id, 'project'::text AS use, t.created_at AS at FROM public.projects t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.id)
    UNION ALL SELECT t.org_id, 'diary'::text AS use, t.created_at AS at FROM public.project_diary t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'file'::text AS use, t.created_at AS at FROM public.project_files t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'snag'::text AS use, t.created_at AS at FROM public.project_snags t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'handover'::text AS use, t.created_at AS at FROM public.project_handovers t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'safety'::text AS use, t.created_at AS at FROM public.safety_documents t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'check_in'::text AS use, t.checked_in_at AS at FROM public.site_visits t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'worker'::text AS use, t.created_at AS at FROM public.workers t WHERE t.member_id IS NULL
    UNION ALL SELECT t.org_id, 'cost'::text AS use, t.created_at AS at FROM public.expenses t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'cost'::text AS use, t.created_at AS at FROM public.purchase_orders t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'lead'::text AS use, t.created_at AS at FROM public.leads t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.id)
    UNION ALL SELECT t.org_id, 'automation'::text AS use, t.created_at AS at FROM public.automations t WHERE true
    UNION ALL SELECT t.org_id, 'survey'::text AS use, t.created_at AS at FROM public.survey_bookings t WHERE true
    UNION ALL SELECT t.org_id, 'xero'::text AS use, t.created_at AS at FROM public.xero_connections t WHERE true
    UNION ALL SELECT t.org_id, 'quickbooks'::text AS use, t.created_at AS at FROM public.qbo_connections t WHERE true
    UNION ALL SELECT t.org_id, 'contract'::text AS use, t.created_at AS at FROM public.contracts t WHERE NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.project_id)
    UNION ALL SELECT t.org_id, 'contract_sent'::text AS use, t.sent_at AS at FROM public.contract_versions t WHERE t.version_no = 1 AND NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.client_id)
    UNION ALL SELECT t.org_id, 'contract_signed'::text AS use, t.signed_at AS at FROM public.contract_versions t WHERE t.signed_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.sample_records s WHERE s.org_id = t.org_id AND s.record_id = t.client_id)
    UNION ALL SELECT t.org_id, 'product'::text AS use, t.created_at AS at FROM public.products t WHERE true
    UNION ALL SELECT t.org_id, 'basket'::text AS use, t.created_at AS at FROM public.product_baskets t WHERE true
  ) e
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL
  GROUP BY e.org_id, e.use
$$;--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_feature_use(date) OWNER TO builderos_metrics;--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM builderos_metrics;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_feature_use(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_feature_use(date) TO builderos_app;
