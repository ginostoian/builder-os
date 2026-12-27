ALTER TYPE "public"."notification_kind" ADD VALUE 'basket_saved';--> statement-breakpoint
CREATE TABLE "product_baskets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"code" text NOT NULL,
	"content" jsonb NOT NULL,
	"name" text,
	"email" text,
	"phone" text,
	"note" text,
	"opened_at" timestamp with time zone,
	"quote_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_baskets_code_key" UNIQUE("org_id","code"),
	CONSTRAINT "product_baskets_code_format" CHECK ("product_baskets"."code" ~ '^[A-Z0-9]{7}$'),
	CONSTRAINT "product_baskets_content_size" CHECK (char_length("product_baskets"."content"::text) <= 200000),
	CONSTRAINT "product_baskets_name_len" CHECK (char_length("product_baskets"."name") between 1 and 200),
	CONSTRAINT "product_baskets_email_len" CHECK (char_length("product_baskets"."email") between 1 and 254),
	CONSTRAINT "product_baskets_phone_len" CHECK (char_length("product_baskets"."phone") between 1 and 32),
	CONSTRAINT "product_baskets_note_len" CHECK (char_length("product_baskets"."note") between 0 and 2000)
);
--> statement-breakpoint
ALTER TABLE "product_baskets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"category" text,
	"description" text DEFAULT '' NOT NULL,
	"brand" text,
	"sku" text,
	"size" text,
	"lead_time" text,
	"unit" text DEFAULT 'each' NOT NULL,
	"price_pence" integer,
	"stock" integer,
	"option_label" text,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"photos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"docs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"live" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "products_name_len" CHECK (char_length("products"."name") between 1 and 200),
	CONSTRAINT "products_category_len" CHECK (char_length("products"."category") between 1 and 200),
	CONSTRAINT "products_description_len" CHECK (char_length("products"."description") between 0 and 2000),
	CONSTRAINT "products_brand_len" CHECK (char_length("products"."brand") between 1 and 200),
	CONSTRAINT "products_sku_len" CHECK (char_length("products"."sku") between 1 and 50),
	CONSTRAINT "products_size_len" CHECK (char_length("products"."size") between 1 and 200),
	CONSTRAINT "products_lead_time_len" CHECK (char_length("products"."lead_time") between 1 and 200),
	CONSTRAINT "products_unit_len" CHECK (char_length("products"."unit") between 1 and 50),
	CONSTRAINT "products_option_label_len" CHECK (char_length("products"."option_label") between 1 and 50),
	CONSTRAINT "products_price_range" CHECK ("products"."price_pence" between 0 and 1000000000),
	CONSTRAINT "products_stock_range" CHECK ("products"."stock" between 0 and 1000000),
	CONSTRAINT "products_json" CHECK (jsonb_typeof("products"."options") = 'array' and jsonb_array_length("products"."options") <= 40 and jsonb_typeof("products"."photos") = 'array' and jsonb_array_length("products"."photos") <= 8 and jsonb_typeof("products"."docs") = 'array' and jsonb_array_length("products"."docs") <= 5)
);
--> statement-breakpoint
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "catalogue_slug" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "catalogue_live" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "catalogue" jsonb;--> statement-breakpoint
ALTER TABLE "product_baskets" ADD CONSTRAINT "product_baskets_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_baskets" ADD CONSTRAINT "product_baskets_quote_fk" FOREIGN KEY ("org_id","quote_id") REFERENCES "public"."quotes"("org_id","id") ON DELETE set null ("quote_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_baskets_created_idx" ON "product_baskets" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE INDEX "product_baskets_quote_idx" ON "product_baskets" USING btree ("org_id","quote_id");--> statement-breakpoint
CREATE INDEX "products_list_idx" ON "products" USING btree ("org_id","live","featured","created_at");--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_catalogue_slug_key" UNIQUE("catalogue_slug");--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_catalogue_slug_format" CHECK ("organizations"."catalogue_slug" is null or "organizations"."catalogue_slug" ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$');--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_catalogue_live_slug" CHECK (not "organizations"."catalogue_live" or "organizations"."catalogue_slug" is not null);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "product_baskets" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("product_baskets"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("product_baskets"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "product_baskets" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "products" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("products"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("products"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "products" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
ALTER TABLE "products" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "product_baskets" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT UPDATE (catalogue_slug, catalogue_live, catalogue) ON organizations TO builderos_app;--> statement-breakpoint
GRANT SELECT (catalogue_slug, catalogue_live) ON organizations TO builderos_lookup;--> statement-breakpoint
-- The company behind a public catalogue link, and nothing else about it. Nobody when it's switched off.
CREATE FUNCTION app_catalogue_lookup(p_slug text)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT o.id FROM public.organizations o WHERE o.catalogue_slug = p_slug AND o.catalogue_live AND o.deleted_at IS NULL
$$;--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO builderos_lookup;--> statement-breakpoint
ALTER FUNCTION app_catalogue_lookup(text) OWNER TO builderos_lookup;--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM builderos_lookup;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_catalogue_lookup(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_catalogue_lookup(text) TO builderos_app;--> statement-breakpoint
-- The owner admin counts products and baskets, never what's in them or who left them.
GRANT SELECT (org_id, created_at) ON products TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, created_at) ON product_baskets TO builderos_metrics;--> statement-breakpoint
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
