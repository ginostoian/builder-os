CREATE TYPE "public"."feedback_kind" AS ENUM('bug', 'idea');--> statement-breakpoint
CREATE TYPE "public"."feedback_status" AS ENUM('new', 'looking', 'planned', 'building', 'done', 'declined');--> statement-breakpoint
CREATE TYPE "public"."roadmap_status" AS ENUM('considering', 'planned', 'building', 'done');--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'feedback';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'support_access';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'roadmap';--> statement-breakpoint
CREATE TABLE "feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"kind" "feedback_kind" NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"page" text,
	"device" text,
	"files" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "feedback_status" DEFAULT 'new' NOT NULL,
	"roadmap_item_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "feedback_title_len" CHECK (char_length("feedback"."title") between 1 and 200),
	CONSTRAINT "feedback_body_len" CHECK (char_length("feedback"."body") between 1 and 2000),
	CONSTRAINT "feedback_page_len" CHECK (char_length("feedback"."page") between 1 and 300),
	CONSTRAINT "feedback_device_len" CHECK (char_length("feedback"."device") between 1 and 200),
	CONSTRAINT "feedback_files" CHECK (jsonb_typeof("feedback"."files") = 'array' and jsonb_array_length("feedback"."files") <= 3)
);
--> statement-breakpoint
ALTER TABLE "feedback" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "feedback_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"feedback_id" uuid NOT NULL,
	"from_us" boolean NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_messages_author_len" CHECK (char_length("feedback_messages"."author") between 1 and 200),
	CONSTRAINT "feedback_messages_body_len" CHECK (char_length("feedback_messages"."body") between 1 and 2000)
);
--> statement-breakpoint
ALTER TABLE "feedback_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "roadmap_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"area" text NOT NULL,
	"status" "roadmap_status" NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"shipped_on" date,
	"link" text,
	"announced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roadmap_items_title_len" CHECK (char_length("roadmap_items"."title") between 1 and 200),
	CONSTRAINT "roadmap_items_summary_len" CHECK (char_length("roadmap_items"."summary") between 0 and 2000),
	CONSTRAINT "roadmap_items_area_len" CHECK (char_length("roadmap_items"."area") between 1 and 50),
	CONSTRAINT "roadmap_items_link_local" CHECK ("roadmap_items"."link" is null or ("roadmap_items"."link" like '/%' and "roadmap_items"."link" not like '//%')),
	CONSTRAINT "roadmap_items_shipped" CHECK ("roadmap_items"."status" <> 'done' or "roadmap_items"."shipped_on" is not null)
);
--> statement-breakpoint
ALTER TABLE "roadmap_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "roadmap_votes" (
	"org_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roadmap_votes_pkey" PRIMARY KEY("org_id","member_id","item_id")
);
--> statement-breakpoint
ALTER TABLE "roadmap_votes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "support_access" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"requested_at" timestamp with time zone,
	"requested_by" text,
	"reason" text,
	"granted_at" timestamp with time zone,
	"granted_by" uuid,
	"expires_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "support_access_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "support_access_requested_by_len" CHECK (char_length("support_access"."requested_by") between 1 and 254),
	CONSTRAINT "support_access_reason_len" CHECK (char_length("support_access"."reason") between 1 and 300),
	CONSTRAINT "support_access_granted" CHECK (("support_access"."granted_at" is null) = ("support_access"."expires_at" is null)),
	CONSTRAINT "support_access_length" CHECK ("support_access"."expires_at" <= "support_access"."granted_at" + interval '8 days')
);
--> statement-breakpoint
ALTER TABLE "support_access" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "support_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"access_id" uuid NOT NULL,
	"staff" text NOT NULL,
	"note" text NOT NULL,
	"times" integer DEFAULT 1 NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "support_log_staff_len" CHECK (char_length("support_log"."staff") between 1 and 254),
	CONSTRAINT "support_log_note_len" CHECK (char_length("support_log"."note") between 1 and 200),
	CONSTRAINT "support_log_times_range" CHECK ("support_log"."times" between 1 and 1000000)
);
--> statement-breakpoint
ALTER TABLE "support_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "whats_new_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_roadmap_item_id_roadmap_items_id_fk" FOREIGN KEY ("roadmap_item_id") REFERENCES "public"."roadmap_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_member_fk" FOREIGN KEY ("org_id","member_id") REFERENCES "public"."members"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_messages" ADD CONSTRAINT "feedback_messages_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_messages" ADD CONSTRAINT "feedback_messages_feedback_fk" FOREIGN KEY ("org_id","feedback_id") REFERENCES "public"."feedback"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_votes" ADD CONSTRAINT "roadmap_votes_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_votes" ADD CONSTRAINT "roadmap_votes_item_id_roadmap_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."roadmap_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_votes" ADD CONSTRAINT "roadmap_votes_member_fk" FOREIGN KEY ("org_id","member_id") REFERENCES "public"."members"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_access" ADD CONSTRAINT "support_access_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_access" ADD CONSTRAINT "support_access_granted_by_fk" FOREIGN KEY ("org_id","granted_by") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_log" ADD CONSTRAINT "support_log_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_log" ADD CONSTRAINT "support_log_access_fk" FOREIGN KEY ("org_id","access_id") REFERENCES "public"."support_access"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feedback_list_idx" ON "feedback" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE INDEX "feedback_roadmap_idx" ON "feedback" USING btree ("roadmap_item_id");--> statement-breakpoint
CREATE INDEX "feedback_messages_idx" ON "feedback_messages" USING btree ("org_id","feedback_id","created_at");--> statement-breakpoint
CREATE INDEX "roadmap_items_list_idx" ON "roadmap_items" USING btree ("published","status","shipped_on");--> statement-breakpoint
CREATE INDEX "roadmap_votes_item_idx" ON "roadmap_votes" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "support_access_list_idx" ON "support_access" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE INDEX "support_log_idx" ON "support_log" USING btree ("org_id","at");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "feedback" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("feedback"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("feedback"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "feedback" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "feedback_messages" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("feedback_messages"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("feedback_messages"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "feedback_messages" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "published_or_owner" ON "roadmap_items" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("roadmap_items"."published" or nullif(current_setting('app.org_id', true), '') is null) WITH CHECK (nullif(current_setting('app.org_id', true), '') is null);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "roadmap_votes" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("roadmap_votes"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("roadmap_votes"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "roadmap_votes" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "support_access" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("support_access"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("support_access"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "platform_metrics" ON "support_access" AS PERMISSIVE FOR SELECT TO "builderos_metrics" USING (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "support_log" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("support_log"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("support_log"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
ALTER TABLE "roadmap_items" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "roadmap_votes" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "feedback" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "feedback_messages" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "support_access" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "support_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- The record of what support did can be added to and counted up, never removed or rewritten, by the app.
REVOKE DELETE, UPDATE ON support_log FROM builderos_app;--> statement-breakpoint
GRANT UPDATE (times, last_at) ON support_log TO builderos_app;--> statement-breakpoint
REVOKE DELETE ON support_access FROM builderos_app;--> statement-breakpoint
GRANT SELECT (org_id, member_id, item_id) ON roadmap_votes TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (id, org_id, member_id, kind, title, status, roadmap_item_id, created_at) ON feedback TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, feedback_id, from_us, created_at) ON feedback_messages TO builderos_metrics;--> statement-breakpoint
GRANT SELECT (org_id, requested_at, granted_at, expires_at, ended_at, created_at) ON support_access TO builderos_metrics;--> statement-breakpoint
-- Everything sent to us, newest first. Their words to us are read one report at a time, in its own company.
-- `waiting`: the last word is theirs, and it isn't closed.
CREATE FUNCTION app_platform_feedback()
RETURNS TABLE (id uuid, org_id uuid, company text, person text, kind text, title text, status text, roadmap_item_id uuid, created_at timestamptz, last_at timestamptz, waiting boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT f.id, f.org_id, o.name, m.name, f.kind::text, f.title, f.status::text, f.roadmap_item_id, f.created_at, coalesce(l.created_at, f.created_at),
    f.status NOT IN ('done', 'declined') AND CASE WHEN l.created_at IS NULL THEN f.status = 'new' ELSE NOT l.from_us END
  FROM public.feedback f
  JOIN public.organizations o ON o.id = f.org_id AND o.deleted_at IS NULL
  JOIN public.members m ON m.org_id = f.org_id AND m.id = f.member_id
  LEFT JOIN LATERAL (SELECT x.created_at, x.from_us FROM public.feedback_messages x WHERE x.org_id = f.org_id AND x.feedback_id = f.id ORDER BY x.created_at DESC LIMIT 1) l ON true
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL
  ORDER BY f.created_at DESC
  LIMIT 2000
$$;--> statement-breakpoint
-- Votes for each roadmap item. A total only, so anyone in the app may see it.
CREATE FUNCTION app_roadmap_votes()
RETURNS TABLE (item_id uuid, votes integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$ SELECT v.item_id, count(*)::int FROM public.roadmap_votes v GROUP BY v.item_id $$;--> statement-breakpoint
-- Who voted for an item, so they can be told when it's done.
CREATE FUNCTION app_platform_roadmap_voters(p_item uuid)
RETURNS TABLE (org_id uuid, member_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$ SELECT v.org_id, v.member_id FROM public.roadmap_votes v WHERE nullif(current_setting('app.org_id', true), '') IS NULL AND v.item_id = p_item $$;--> statement-breakpoint
-- Companies our support can go into now, or has asked to.
CREATE FUNCTION app_platform_support_access()
RETURNS TABLE (org_id uuid, company text, granted_at timestamptz, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT DISTINCT ON (a.org_id) a.org_id, o.name, a.granted_at, a.expires_at
  FROM public.support_access a JOIN public.organizations o ON o.id = a.org_id AND o.deleted_at IS NULL
  WHERE nullif(current_setting('app.org_id', true), '') IS NULL AND a.ended_at IS NULL AND (a.expires_at IS NULL OR a.expires_at > now())
  ORDER BY a.org_id, a.created_at DESC
$$;--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_feedback() OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_roadmap_votes() OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_roadmap_voters(uuid) OWNER TO builderos_metrics;--> statement-breakpoint
ALTER FUNCTION app_platform_support_access() OWNER TO builderos_metrics;--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM builderos_metrics;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_feedback() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_feedback() TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_roadmap_votes() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_roadmap_votes() TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_roadmap_voters(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_roadmap_voters(uuid) TO builderos_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_platform_support_access() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_platform_support_access() TO builderos_app;
