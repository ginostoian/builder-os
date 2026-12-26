CREATE TABLE "company_profiles" (
	"org_id" uuid PRIMARY KEY NOT NULL,
	"trade" text,
	"size" text,
	"before" text,
	"heard" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_profiles_format" CHECK (coalesce("company_profiles"."trade", 'x') ~ '^[a-z0-9_]{1,30}$' and coalesce("company_profiles"."size", 'x') ~ '^[a-z0-9_]{1,30}$' and coalesce("company_profiles"."before", 'x') ~ '^[a-z0-9_]{1,30}$' and coalesce("company_profiles"."heard", 'x') ~ '^[a-z0-9_]{1,30}$')
);
--> statement-breakpoint
ALTER TABLE "company_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "member_area_activity" (
	"org_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"day" date NOT NULL,
	"area" text NOT NULL,
	"views" integer DEFAULT 1 NOT NULL,
	"phone_views" integer DEFAULT 0 NOT NULL,
	"locked_views" integer DEFAULT 0 NOT NULL,
	"hours" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "member_area_activity_pkey" PRIMARY KEY("org_id","member_id","day","area"),
	CONSTRAINT "member_area_activity_area_format" CHECK ("member_area_activity"."area" ~ '^[a-z_]{1,30}$'),
	CONSTRAINT "member_area_activity_views_range" CHECK ("member_area_activity"."views" between 0 and 1000000),
	CONSTRAINT "member_area_activity_parts_range" CHECK ("member_area_activity"."phone_views" between 0 and "member_area_activity"."views" and "member_area_activity"."locked_views" between 0 and "member_area_activity"."views"),
	CONSTRAINT "member_area_activity_hours_range" CHECK ("member_area_activity"."hours" between 0 and 16777215)
);
--> statement-breakpoint
ALTER TABLE "member_area_activity" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "company_profiles" ADD CONSTRAINT "company_profiles_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_area_activity" ADD CONSTRAINT "member_area_activity_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_area_activity" ADD CONSTRAINT "member_area_activity_member_fk" FOREIGN KEY ("org_id","member_id") REFERENCES "public"."members"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "member_area_activity_day_idx" ON "member_area_activity" USING btree ("day");--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "automations" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "clients" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "expenses" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "floor_plans" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "project_diary" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "project_files" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "project_handovers" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "project_snags" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "purchase_orders" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "quote_decisions" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "quote_events" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "quotes" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "safety_documents" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "sample_records" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "services" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "site_visits" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "survey_bookings" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "variations" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "workers" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "xero_connections" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "company_profiles" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("company_profiles"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("company_profiles"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "company_profiles" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "member_area_activity" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("member_area_activity"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("member_area_activity"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "member_area_activity" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
ALTER TABLE "company_profiles" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "member_area_activity" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Rows go with the member or the company; the app never deletes them.
REVOKE DELETE ON member_area_activity, company_profiles FROM builderos_app;--> statement-breakpoint
-- Dates and kinds only from customers' work: never names, amounts or anything they typed.
GRANT SELECT (org_id, id, created_at) ON clients TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, id, kind, created_at) ON services TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, id, created_at) ON quotes TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, quote_id, kind, created_at) ON quote_events TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, quote_id, decision, created_at) ON quote_decisions TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, quote_id, created_at) ON variations TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, member_id, created_at) ON workers TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, project_id, created_at) ON project_diary TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, project_id, created_at) ON project_files TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, project_id, created_at) ON project_snags TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, project_id, created_at) ON project_handovers TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, project_id, created_at) ON safety_documents TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, project_id, checked_in_at) ON site_visits TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, project_id, created_at) ON purchase_orders TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, project_id, created_at) ON expenses TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, created_at) ON automations TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, created_at) ON survey_bookings TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, created_at) ON xero_connections TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, is_template, created_at) ON floor_plans TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, record_id) ON sample_records TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (is_sample, created_at) ON invoices TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (id) ON projects TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (id) ON leads TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (quote_id) ON quote_versions TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (vat_number, logo_url, bank_account_name, sample_data) ON organizations TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (name, email, role, clerk_user_id, onboarding_tour_at) ON members TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, member_id, day, area, views, phone_views, locked_views, hours) ON member_area_activity TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, trade, size, before, heard, created_at) ON company_profiles TO builderos_metrics;--> statement-breakpoint
-- What each company has made with each feature: how many, how many in 30 days, first and last. Example data left out.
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
  ) e
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL
  GROUP BY e.org_id, e.use
$$;--> statement-breakpoint
-- How far each company has set itself up, and what it told us about itself.
CREATE FUNCTION app_platform_setup()
RETURNS TABLE (org_id uuid, details boolean, logo boolean, bank boolean, sample_data text, toured integer, trade text, size text, before text, heard text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT o.id, (o.vat_number IS NOT NULL OR o.trading_name IS NOT NULL), o.logo_url IS NOT NULL, o.bank_account_name IS NOT NULL, o.sample_data,
    (SELECT count(*) FROM public.members m WHERE m.org_id = o.id AND m.active AND m.onboarding_tour_at IS NOT NULL)::int,
    p.trade, p.size, p.before, p.heard
  FROM public.organizations o LEFT JOIN public.company_profiles p ON p.org_id = o.id
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL
$$;--> statement-breakpoint
-- People active in each week after a company joined (week 0 is its first seven days), for its first 13 weeks.
CREATE FUNCTION app_platform_company_weeks()
RETURNS TABLE (org_id uuid, week integer, people integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT a.org_id, ((a.day - (o.created_at AT TIME ZONE 'Europe/London')::date) / 7)::int AS week, count(DISTINCT a.member_id)::int
  FROM public.member_activity a JOIN public.organizations o ON o.id = a.org_id
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL AND a.day - (o.created_at AT TIME ZONE 'Europe/London')::date BETWEEN 0 AND 90
  GROUP BY 1, 2
$$;--> statement-breakpoint
-- One company's use, day by day.
CREATE FUNCTION app_platform_company_days(p_org uuid, p_from date)
RETURNS TABLE (day date, people integer, views integer, sessions integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT a.day, count(*)::int, sum(a.views)::int, sum(a.sessions)::int
  FROM public.member_activity a WHERE nullif(current_setting('app.org_id', true), '') IS NULL AND a.org_id = p_org AND a.day >= p_from GROUP BY a.day ORDER BY a.day
$$;--> statement-breakpoint
-- Which areas of the app each company used since a day.
CREATE FUNCTION app_platform_area_use(p_from date)
RETURNS TABLE (org_id uuid, area text, people integer, views bigint, phone_views bigint, locked_views bigint)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT a.org_id, a.area, count(DISTINCT a.member_id)::int, sum(a.views), sum(a.phone_views), sum(a.locked_views)
  FROM public.member_area_activity a WHERE nullif(current_setting('app.org_id', true), '') IS NULL AND a.day >= p_from GROUP BY a.org_id, a.area
$$;--> statement-breakpoint
-- When people use it: for each weekday (1 is Monday) and UK hour, how many times someone was active in that hour.
CREATE FUNCTION app_platform_hours(p_from date)
RETURNS TABLE (weekday integer, hour integer, people integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT extract(isodow FROM d.day)::int, h.hour, count(*)::int
  FROM (SELECT a.day, bit_or(a.hours) AS hours FROM public.member_area_activity a WHERE nullif(current_setting('app.org_id', true), '') IS NULL AND a.day >= p_from GROUP BY a.org_id, a.member_id, a.day) d
  JOIN generate_series(0, 23) AS h(hour) ON (d.hours >> h.hour) & 1 = 1
  GROUP BY 1, 2
$$;--> statement-breakpoint
-- Logins, for one company or all. Without `p_detail`: Admins only, as contacts, and no usage. Emails are only ever Admins'.
CREATE FUNCTION app_platform_people(p_today date, p_org uuid, p_detail boolean)
RETURNS TABLE (org_id uuid, member_id uuid, name text, email text, role public.member_role, active boolean, joined_at timestamptz, last_at timestamptz, days_30 integer, views_30 integer, sessions_30 integer, top_area text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT m.org_id, m.id, m.name, CASE WHEN m.role = 'admin' THEN m.email END, m.role, m.active, m.created_at,
    CASE WHEN p_detail THEN (SELECT max(a.last_at) FROM public.member_activity a WHERE a.org_id = m.org_id AND a.member_id = m.id) END,
    CASE WHEN p_detail THEN u.days END, CASE WHEN p_detail THEN u.views END, CASE WHEN p_detail THEN u.sessions END,
    CASE WHEN p_detail THEN (SELECT x.area FROM public.member_area_activity x WHERE x.org_id = m.org_id AND x.member_id = m.id AND x.day > p_today - 30 GROUP BY x.area ORDER BY sum(x.views) DESC, x.area LIMIT 1) END
  FROM public.members m JOIN public.organizations o ON o.id = m.org_id
  CROSS JOIN LATERAL (
    SELECT count(*)::int AS days, coalesce(sum(a.views), 0)::int AS views, coalesce(sum(a.sessions), 0)::int AS sessions
    FROM public.member_activity a WHERE a.org_id = m.org_id AND a.member_id = m.id AND a.day > p_today - 30
  ) u
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL AND o.deleted_at IS NULL AND (p_org IS NULL OR m.org_id = p_org) AND (p_detail OR (m.role = 'admin' AND m.active))
  ORDER BY m.created_at DESC
  LIMIT 5000
$$;--> statement-breakpoint
-- Companies that share a person with another live company (often a duplicate made at sign-up).
CREATE FUNCTION app_platform_shared_people()
RETURNS TABLE (org_id uuid, other_org_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT DISTINCT a.org_id, b.org_id
  FROM public.members a JOIN public.members b ON b.clerk_user_id = a.clerk_user_id AND b.org_id <> a.org_id AND b.active
  JOIN public.organizations oa ON oa.id = a.org_id AND oa.deleted_at IS NULL
  JOIN public.organizations ob ON ob.id = b.org_id AND ob.deleted_at IS NULL
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL AND a.active
$$;--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_feature_use(date) OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_setup() OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_company_weeks() OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_company_days(uuid, date) OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_area_use(date) OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_hours(date) OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_people(date, uuid, boolean) OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_shared_people() OWNER TO builderos_metrics;--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM builderos_metrics;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_feature_use(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_feature_use(date) TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_setup() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_setup() TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_company_weeks() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_company_weeks() TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_company_days(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_company_days(uuid, date) TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_area_use(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_area_use(date) TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_hours(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_hours(date) TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_people(date, uuid, boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_people(date, uuid, boolean) TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_shared_people() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_shared_people() TO builderos_app;
