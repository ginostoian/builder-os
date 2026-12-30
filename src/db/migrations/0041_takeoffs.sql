CREATE TABLE "quote_takeoffs" (
	"org_id" uuid NOT NULL,
	"quote_id" uuid NOT NULL,
	"takeoff_id" uuid NOT NULL,
	"sent" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quote_takeoffs_pkey" PRIMARY KEY("org_id","quote_id","takeoff_id")
);
--> statement-breakpoint
ALTER TABLE "quote_takeoffs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "takeoff_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"takeoff_id" uuid NOT NULL,
	"name" text NOT NULL,
	"mime" text,
	"bytes" integer NOT NULL,
	"parts" text[] DEFAULT '{}'::text[] NOT NULL,
	"ready" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "takeoff_files_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "takeoff_files_name_len" CHECK (char_length("takeoff_files"."name") between 1 and 200),
	CONSTRAINT "takeoff_files_bytes" CHECK ("takeoff_files"."bytes" between 1 and 60000000),
	CONSTRAINT "takeoff_files_parts_max" CHECK (cardinality("takeoff_files"."parts") <= 60)
);
--> statement-breakpoint
ALTER TABLE "takeoff_files" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "takeoff_sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"lines" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "takeoff_sets_name_len" CHECK (char_length("takeoff_sets"."name") between 1 and 200),
	CONSTRAINT "takeoff_sets_kind" CHECK ("takeoff_sets"."kind" in ('area', 'wall', 'line', 'count')),
	CONSTRAINT "takeoff_sets_lines_size" CHECK (char_length("takeoff_sets"."lines"::text) <= 60000)
);
--> statement-breakpoint
ALTER TABLE "takeoff_sets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "takeoffs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"project_id" uuid,
	"client_id" uuid,
	"content" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_by_member_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "takeoffs_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "takeoffs_name_len" CHECK (char_length("takeoffs"."name") between 1 and 200),
	CONSTRAINT "takeoffs_content_size" CHECK (char_length("takeoffs"."content"::text) <= 4000000)
);
--> statement-breakpoint
ALTER TABLE "takeoffs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quote_takeoffs" ADD CONSTRAINT "quote_takeoffs_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_takeoffs" ADD CONSTRAINT "quote_takeoffs_quote_fk" FOREIGN KEY ("org_id","quote_id") REFERENCES "public"."quotes"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_takeoffs" ADD CONSTRAINT "quote_takeoffs_takeoff_fk" FOREIGN KEY ("org_id","takeoff_id") REFERENCES "public"."takeoffs"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_files" ADD CONSTRAINT "takeoff_files_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_files" ADD CONSTRAINT "takeoff_files_takeoff_fk" FOREIGN KEY ("org_id","takeoff_id") REFERENCES "public"."takeoffs"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoff_sets" ADD CONSTRAINT "takeoff_sets_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoffs" ADD CONSTRAINT "takeoffs_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoffs" ADD CONSTRAINT "takeoffs_project_fk" FOREIGN KEY ("org_id","project_id") REFERENCES "public"."projects"("org_id","id") ON DELETE set null ("project_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoffs" ADD CONSTRAINT "takeoffs_client_fk" FOREIGN KEY ("org_id","client_id") REFERENCES "public"."clients"("org_id","id") ON DELETE set null ("client_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takeoffs" ADD CONSTRAINT "takeoffs_member_fk" FOREIGN KEY ("org_id","created_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quote_takeoffs_takeoff_idx" ON "quote_takeoffs" USING btree ("org_id","takeoff_id");--> statement-breakpoint
CREATE INDEX "takeoff_files_takeoff_idx" ON "takeoff_files" USING btree ("org_id","takeoff_id");--> statement-breakpoint
CREATE INDEX "takeoff_sets_org_idx" ON "takeoff_sets" USING btree ("org_id","name");--> statement-breakpoint
CREATE INDEX "takeoffs_updated_idx" ON "takeoffs" USING btree ("org_id","updated_at");--> statement-breakpoint
CREATE INDEX "takeoffs_project_idx" ON "takeoffs" USING btree ("org_id","project_id");--> statement-breakpoint
CREATE INDEX "takeoffs_client_idx" ON "takeoffs" USING btree ("org_id","client_id");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quote_takeoffs" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("quote_takeoffs"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("quote_takeoffs"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "takeoff_files" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("takeoff_files"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("takeoff_files"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "takeoff_sets" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("takeoff_sets"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("takeoff_sets"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "takeoffs" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("takeoffs"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("takeoffs"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "takeoffs" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
-- (and "ON DELETE set null (column)" above: clear only the link, never org_id)
ALTER TABLE "takeoffs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "takeoff_files" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "takeoff_sets" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quote_takeoffs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- ── Counted on the owner admin's Usage page ─────────────────────────────────
GRANT SELECT (org_id, created_at) ON takeoffs TO builderos_metrics;--> statement-breakpoint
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
    UNION ALL SELECT t.org_id, 'takeoff'::text AS use, t.created_at AS at FROM public.takeoffs t WHERE true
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
