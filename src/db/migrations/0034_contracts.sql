CREATE TYPE "public"."contract_kind" AS ENUM('homeowner', 'business');--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'contract_signed';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'contract_change';--> statement-breakpoint
CREATE TABLE "contract_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" "contract_kind" NOT NULL,
	"doc" jsonb NOT NULL,
	"uploaded" boolean DEFAULT false NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_by_member_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contract_templates_name_len" CHECK (char_length("contract_templates"."name") between 1 and 200),
	CONSTRAINT "contract_templates_doc_size" CHECK (char_length("contract_templates"."doc"::text) <= 1500000)
);
--> statement-breakpoint
ALTER TABLE "contract_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "contract_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"contract_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"quote_id" uuid,
	"version_no" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"sent_by_member_id" uuid,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"withdrawn_at" timestamp with time zone,
	"change_note" text,
	"change_note_at" timestamp with time zone,
	"full_name" text,
	"signature" text,
	"start_early" boolean,
	"signed_at" timestamp with time zone,
	"ip" text,
	"user_agent" text,
	CONSTRAINT "contract_versions_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "contract_versions_no_key" UNIQUE("org_id","contract_id","version_no"),
	CONSTRAINT "contract_versions_hash_format" CHECK ("contract_versions"."content_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "contract_versions_change_note_len" CHECK (char_length("contract_versions"."change_note") between 1 and 2000),
	CONSTRAINT "contract_versions_full_name_len" CHECK (char_length("contract_versions"."full_name") between 1 and 200),
	CONSTRAINT "contract_versions_signature_len" CHECK (char_length("contract_versions"."signature") between 1 and 200),
	CONSTRAINT "contract_versions_ip_len" CHECK (char_length("contract_versions"."ip") between 0 and 64),
	CONSTRAINT "contract_versions_user_agent_len" CHECK (char_length("contract_versions"."user_agent") between 0 and 500),
	CONSTRAINT "contract_versions_signed_complete" CHECK (("contract_versions"."signed_at" is null and "contract_versions"."signature" is null) or ("contract_versions"."withdrawn_at" is null and "contract_versions"."signed_at" is not null and "contract_versions"."full_name" is not null and "contract_versions"."signature" is not null))
);
--> statement-breakpoint
ALTER TABLE "contract_versions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"quote_id" uuid,
	"title" text NOT NULL,
	"kind" "contract_kind" NOT NULL,
	"doc" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_by_member_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contracts_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "contracts_title_len" CHECK (char_length("contracts"."title") between 1 and 200),
	CONSTRAINT "contracts_doc_size" CHECK (char_length("contracts"."doc"::text) <= 1500000)
);
--> statement-breakpoint
ALTER TABLE "contracts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contract_templates" ADD CONSTRAINT "contract_templates_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_templates" ADD CONSTRAINT "contract_templates_member_fk" FOREIGN KEY ("org_id","created_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_versions" ADD CONSTRAINT "contract_versions_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_versions" ADD CONSTRAINT "contract_versions_contract_fk" FOREIGN KEY ("org_id","contract_id") REFERENCES "public"."contracts"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_versions" ADD CONSTRAINT "contract_versions_client_fk" FOREIGN KEY ("org_id","client_id") REFERENCES "public"."clients"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_versions" ADD CONSTRAINT "contract_versions_quote_fk" FOREIGN KEY ("org_id","quote_id") REFERENCES "public"."quotes"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_versions" ADD CONSTRAINT "contract_versions_member_fk" FOREIGN KEY ("org_id","sent_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_project_fk" FOREIGN KEY ("org_id","project_id") REFERENCES "public"."projects"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_quote_fk" FOREIGN KEY ("org_id","quote_id") REFERENCES "public"."quotes"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_member_fk" FOREIGN KEY ("org_id","created_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contract_templates_org_idx" ON "contract_templates" USING btree ("org_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "contract_versions_one_live" ON "contract_versions" USING btree ("org_id","contract_id") WHERE "contract_versions"."withdrawn_at" is null;--> statement-breakpoint
CREATE INDEX "contract_versions_client_idx" ON "contract_versions" USING btree ("org_id","client_id");--> statement-breakpoint
CREATE INDEX "contract_versions_quote_idx" ON "contract_versions" USING btree ("org_id","quote_id");--> statement-breakpoint
CREATE INDEX "contracts_project_idx" ON "contracts" USING btree ("org_id","project_id");--> statement-breakpoint
CREATE INDEX "contracts_updated_idx" ON "contracts" USING btree ("org_id","updated_at");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "contract_templates" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("contract_templates"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("contract_templates"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "contract_versions" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("contract_versions"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("contract_versions"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "contract_versions" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "contracts" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("contracts"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("contracts"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "contracts" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
ALTER TABLE "contracts" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contract_versions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contract_templates" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- What was sent, and what was signed, are records. The app can't delete them, and after sending it can only
-- withdraw a version, note a change the client asked for, or record their signature. Signed is final.
REVOKE DELETE ON "contract_versions" FROM builderos_app;--> statement-breakpoint
CREATE FUNCTION contract_versions_guard() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF OLD.signed_at IS NOT NULL OR OLD.withdrawn_at IS NOT NULL THEN
    RAISE EXCEPTION 'a signed or withdrawn contract is final' USING ERRCODE = '42501';
  END IF;
  IF (NEW.id, NEW.org_id, NEW.contract_id, NEW.client_id, NEW.quote_id, NEW.version_no, NEW.snapshot, NEW.content_hash, NEW.sent_by_member_id, NEW.sent_at)
     IS DISTINCT FROM
     (OLD.id, OLD.org_id, OLD.contract_id, OLD.client_id, OLD.quote_id, OLD.version_no, OLD.snapshot, OLD.content_hash, OLD.sent_by_member_id, OLD.sent_at) THEN
    RAISE EXCEPTION 'a sent contract cannot be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;--> statement-breakpoint
CREATE TRIGGER contract_versions_guard BEFORE UPDATE ON contract_versions FOR EACH ROW EXECUTE FUNCTION contract_versions_guard();--> statement-breakpoint
-- The owner's admin counts contracts too: when, never what's in them.
GRANT SELECT (org_id, project_id, created_at) ON contracts TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, client_id, version_no, sent_at, signed_at) ON contract_versions TO builderos_metrics;--> statement-breakpoint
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
  ) e
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL
  GROUP BY e.org_id, e.use
$$;--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_feature_use(date) OWNER TO builderos_metrics;--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM builderos_metrics;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_feature_use(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_feature_use(date) TO builderos_app;
