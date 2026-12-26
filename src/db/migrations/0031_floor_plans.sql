CREATE TABLE "floor_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"project_id" uuid,
	"client_id" uuid,
	"is_template" boolean DEFAULT false NOT NULL,
	"content" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_by_member_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "floor_plans_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "floor_plans_name_len" CHECK (char_length("floor_plans"."name") between 1 and 200),
	CONSTRAINT "floor_plans_content_size" CHECK (char_length("floor_plans"."content"::text) <= 800000)
);
--> statement-breakpoint
ALTER TABLE "floor_plans" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "floor_plans" ADD CONSTRAINT "floor_plans_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "floor_plans" ADD CONSTRAINT "floor_plans_project_fk" FOREIGN KEY ("org_id","project_id") REFERENCES "public"."projects"("org_id","id") ON DELETE set null ("project_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "floor_plans" ADD CONSTRAINT "floor_plans_client_fk" FOREIGN KEY ("org_id","client_id") REFERENCES "public"."clients"("org_id","id") ON DELETE set null ("client_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "floor_plans" ADD CONSTRAINT "floor_plans_member_fk" FOREIGN KEY ("org_id","created_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "floor_plans_updated_idx" ON "floor_plans" USING btree ("org_id","is_template","updated_at");--> statement-breakpoint
CREATE INDEX "floor_plans_project_idx" ON "floor_plans" USING btree ("org_id","project_id");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "floor_plans" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("floor_plans"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("floor_plans"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
-- Above: "set null" names its column, so deleting a project or client doesn't clear org_id as well.
ALTER TABLE "floor_plans" FORCE ROW LEVEL SECURITY;
