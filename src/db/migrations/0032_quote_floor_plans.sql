CREATE TABLE "quote_floor_plans" (
	"org_id" uuid NOT NULL,
	"quote_id" uuid NOT NULL,
	"floor_plan_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "quote_floor_plans_pkey" PRIMARY KEY("org_id","quote_id","floor_plan_id"),
	CONSTRAINT "quote_floor_plans_position_nonneg" CHECK ("quote_floor_plans"."position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "quote_floor_plans" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quote_floor_plans" ADD CONSTRAINT "quote_floor_plans_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_floor_plans" ADD CONSTRAINT "quote_floor_plans_quote_fk" FOREIGN KEY ("org_id","quote_id") REFERENCES "public"."quotes"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_floor_plans" ADD CONSTRAINT "quote_floor_plans_plan_fk" FOREIGN KEY ("org_id","floor_plan_id") REFERENCES "public"."floor_plans"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quote_floor_plans_plan_idx" ON "quote_floor_plans" USING btree ("org_id","floor_plan_id");--> statement-breakpoint
CREATE INDEX "floor_plans_client_idx" ON "floor_plans" USING btree ("org_id","client_id");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quote_floor_plans" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("quote_floor_plans"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("quote_floor_plans"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
ALTER TABLE "quote_floor_plans" FORCE ROW LEVEL SECURITY;
