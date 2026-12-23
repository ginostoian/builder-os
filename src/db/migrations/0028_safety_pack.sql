CREATE TYPE "public"."safety_kind" AS ENUM('rams', 'cpp');--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'safety_to_sign';--> statement-breakpoint
CREATE TABLE "safety_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"kind" "safety_kind" NOT NULL,
	"title" text NOT NULL,
	"content" jsonb NOT NULL,
	"created_by_member_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "safety_documents_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "safety_documents_title_len" CHECK (char_length("safety_documents"."title") between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "safety_documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "safety_issues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"issued_by_member_id" uuid,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "safety_issues_org_id_id_key" UNIQUE("org_id","id"),
	CONSTRAINT "safety_issues_version_key" UNIQUE("org_id","document_id","version"),
	CONSTRAINT "safety_issues_version_range" CHECK ("safety_issues"."version" between 1 and 1000)
);
--> statement-breakpoint
ALTER TABLE "safety_issues" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "safety_signatures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"issue_id" uuid NOT NULL,
	"worker_id" uuid,
	"full_name" text NOT NULL,
	"company" text,
	"member_id" uuid,
	"signed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "safety_signatures_full_name_len" CHECK (char_length("safety_signatures"."full_name") between 1 and 200),
	CONSTRAINT "safety_signatures_company_len" CHECK (char_length("safety_signatures"."company") between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "safety_signatures" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "safety_documents" ADD CONSTRAINT "safety_documents_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_documents" ADD CONSTRAINT "safety_documents_project_fk" FOREIGN KEY ("org_id","project_id") REFERENCES "public"."projects"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_documents" ADD CONSTRAINT "safety_documents_member_fk" FOREIGN KEY ("org_id","created_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_issues" ADD CONSTRAINT "safety_issues_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_issues" ADD CONSTRAINT "safety_issues_document_fk" FOREIGN KEY ("org_id","document_id") REFERENCES "public"."safety_documents"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_issues" ADD CONSTRAINT "safety_issues_member_fk" FOREIGN KEY ("org_id","issued_by_member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_signatures" ADD CONSTRAINT "safety_signatures_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_signatures" ADD CONSTRAINT "safety_signatures_issue_fk" FOREIGN KEY ("org_id","issue_id") REFERENCES "public"."safety_issues"("org_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_signatures" ADD CONSTRAINT "safety_signatures_worker_fk" FOREIGN KEY ("org_id","worker_id") REFERENCES "public"."workers"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "safety_signatures" ADD CONSTRAINT "safety_signatures_member_fk" FOREIGN KEY ("org_id","member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "safety_documents_project_idx" ON "safety_documents" USING btree ("org_id","project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "safety_signatures_once" ON "safety_signatures" USING btree ("org_id","issue_id","worker_id") WHERE "safety_signatures"."worker_id" is not null;--> statement-breakpoint
CREATE INDEX "safety_signatures_issue_idx" ON "safety_signatures" USING btree ("org_id","issue_id");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "safety_documents" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("safety_documents"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("safety_documents"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "safety_issues" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("safety_issues"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("safety_issues"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "safety_signatures" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("safety_signatures"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("safety_signatures"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
ALTER TABLE "safety_documents" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "safety_issues" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "safety_signatures" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- What was issued and who signed it are records: written once, never edited or deleted by the app.
REVOKE UPDATE, DELETE ON "safety_issues" FROM builderos_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "safety_signatures" FROM builderos_app;
