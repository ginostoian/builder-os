ALTER TYPE "public"."notification_kind" ADD VALUE 'kitchen_feedback';--> statement-breakpoint
CREATE TABLE "floor_plan_kitchens" (
	"org_id" uuid NOT NULL,
	"floor_plan_id" uuid NOT NULL,
	"prices" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"markup_bps" integer DEFAULT 0 NOT NULL,
	"share_token" text,
	"share" jsonb,
	"shared_name" text,
	"shared_plan" jsonb,
	"shared_price_pence" integer,
	"shared_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "floor_plan_kitchens_pkey" PRIMARY KEY("org_id","floor_plan_id"),
	CONSTRAINT "floor_plan_kitchens_prices_size" CHECK (char_length("floor_plan_kitchens"."prices"::text) <= 200000),
	CONSTRAINT "floor_plan_kitchens_share_size" CHECK (char_length("floor_plan_kitchens"."share"::text) <= 100000),
	CONSTRAINT "floor_plan_kitchens_shared_size" CHECK (char_length("floor_plan_kitchens"."shared_plan"::text) <= 800000)
);
--> statement-breakpoint
ALTER TABLE "floor_plan_kitchens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kitchen_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"floor_plan_id" uuid NOT NULL,
	"name" text NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"style" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kitchen_feedback_name_len" CHECK (char_length("kitchen_feedback"."name") between 1 and 200),
	CONSTRAINT "kitchen_feedback_message_len" CHECK (char_length("kitchen_feedback"."message") between 0 and 2000),
	CONSTRAINT "kitchen_feedback_style_size" CHECK (char_length("kitchen_feedback"."style"::text) <= 10000)
);
--> statement-breakpoint
ALTER TABLE "kitchen_feedback" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kitchen_ranges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"supplier" text DEFAULT '' NOT NULL,
	"finishes" jsonb NOT NULL,
	"prices" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kitchen_ranges_name_len" CHECK (char_length("kitchen_ranges"."name") between 1 and 200),
	CONSTRAINT "kitchen_ranges_supplier_len" CHECK (char_length("kitchen_ranges"."supplier") between 0 and 200),
	CONSTRAINT "kitchen_ranges_finishes_size" CHECK (char_length("kitchen_ranges"."finishes"::text) <= 100000),
	CONSTRAINT "kitchen_ranges_prices_size" CHECK (char_length("kitchen_ranges"."prices"::text) <= 200000)
);
--> statement-breakpoint
ALTER TABLE "kitchen_ranges" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "floor_plan_kitchens" ADD CONSTRAINT "floor_plan_kitchens_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "floor_plan_kitchens" ADD CONSTRAINT "floor_plan_kitchens_plan_fk" FOREIGN KEY ("org_id","floor_plan_id") REFERENCES "public"."floor_plans"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kitchen_feedback" ADD CONSTRAINT "kitchen_feedback_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kitchen_feedback" ADD CONSTRAINT "kitchen_feedback_plan_fk" FOREIGN KEY ("org_id","floor_plan_id") REFERENCES "public"."floor_plans"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kitchen_ranges" ADD CONSTRAINT "kitchen_ranges_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "floor_plan_kitchens_token_key" ON "floor_plan_kitchens" USING btree ("share_token");--> statement-breakpoint
CREATE INDEX "kitchen_feedback_plan_idx" ON "kitchen_feedback" USING btree ("org_id","floor_plan_id","created_at");--> statement-breakpoint
CREATE INDEX "kitchen_ranges_org_idx" ON "kitchen_ranges" USING btree ("org_id","name");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "floor_plan_kitchens" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("floor_plan_kitchens"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("floor_plan_kitchens"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "floor_plan_kitchens" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "kitchen_lookup" ON "floor_plan_kitchens" AS PERMISSIVE FOR SELECT TO "builderos_lookup" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "kitchen_feedback" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("kitchen_feedback"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("kitchen_feedback"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "kitchen_ranges" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("kitchen_ranges"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("kitchen_ranges"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
ALTER TABLE "floor_plan_kitchens" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "kitchen_feedback" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "kitchen_ranges" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT (org_id, floor_plan_id, share_token) ON floor_plan_kitchens TO builderos_lookup;--> statement-breakpoint
-- The company and plan behind a shared kitchen link, and nothing else. Nobody once the company is deleted.
CREATE FUNCTION app_kitchen_lookup(p_token text)
RETURNS TABLE (org_id uuid, floor_plan_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT k.org_id, k.floor_plan_id FROM public.floor_plan_kitchens k JOIN public.organizations o ON o.id = k.org_id WHERE k.share_token = p_token AND o.deleted_at IS NULL
$$;--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO builderos_lookup;--> statement-breakpoint
ALTER FUNCTION app_kitchen_lookup(text) OWNER TO builderos_lookup;--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM builderos_lookup;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_kitchen_lookup(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_kitchen_lookup(text) TO builderos_app;--> statement-breakpoint
-- ── Counted on the owner admin's Usage page ─────────────────────────────────
GRANT SELECT (org_id, created_at) ON floor_plan_kitchens TO builderos_metrics;--> statement-breakpoint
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
    UNION ALL SELECT t.org_id, 'kitchen'::text AS use, t.created_at AS at FROM public.floor_plan_kitchens t WHERE true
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
