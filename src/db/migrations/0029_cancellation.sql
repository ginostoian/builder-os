CREATE TYPE "public"."client_kind" AS ENUM('homeowner', 'business');--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'contract_cancelled' BEFORE 'variation_approved';--> statement-breakpoint
ALTER TYPE "public"."quote_event_kind" ADD VALUE 'cancelled';--> statement-breakpoint
ALTER TYPE "public"."quote_status" ADD VALUE 'cancelled';--> statement-breakpoint
CREATE TABLE "contract_cancellations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"quote_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"note" text,
	"member_id" uuid,
	"ip" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contract_cancellations_version_key" UNIQUE("org_id","version_id"),
	CONSTRAINT "contract_cancellations_full_name_len" CHECK (char_length("contract_cancellations"."full_name") between 1 and 200),
	CONSTRAINT "contract_cancellations_note_len" CHECK (char_length("contract_cancellations"."note") between 0 and 2000),
	CONSTRAINT "contract_cancellations_ip_len" CHECK (char_length("contract_cancellations"."ip") between 0 and 64),
	CONSTRAINT "contract_cancellations_user_agent_len" CHECK (char_length("contract_cancellations"."user_agent") between 0 and 500)
);
--> statement-breakpoint
ALTER TABLE "contract_cancellations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "kind" "client_kind" DEFAULT 'homeowner' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "contact_address" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "contact_email" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "contact_phone" text;--> statement-breakpoint
ALTER TABLE "quote_decisions" ADD COLUMN "start_early" boolean;--> statement-breakpoint
ALTER TABLE "contract_cancellations" ADD CONSTRAINT "contract_cancellations_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_cancellations" ADD CONSTRAINT "contract_cancellations_quote_fk" FOREIGN KEY ("org_id","quote_id") REFERENCES "public"."quotes"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_cancellations" ADD CONSTRAINT "contract_cancellations_version_fk" FOREIGN KEY ("org_id","version_id") REFERENCES "public"."quote_versions"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_cancellations" ADD CONSTRAINT "contract_cancellations_member_fk" FOREIGN KEY ("org_id","member_id") REFERENCES "public"."members"("org_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_contact_address_len" CHECK (char_length("organizations"."contact_address") between 1 and 300);--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_contact_email_len" CHECK (char_length("organizations"."contact_email") between 1 and 254);--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_contact_phone_len" CHECK (char_length("organizations"."contact_phone") between 1 and 32);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "contract_cancellations" AS PERMISSIVE FOR ALL TO "builderos_app" USING ("contract_cancellations"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("contract_cancellations"."org_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
-- ── Hand-written additions ────────────────────────────────────────────────────
ALTER TABLE "contract_cancellations" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- A cancellation is a record: written once, never edited or deleted by the app.
REVOKE UPDATE, DELETE ON "contract_cancellations" FROM builderos_app;--> statement-breakpoint
GRANT UPDATE (contact_address, contact_email, contact_phone) ON organizations TO builderos_app;--> statement-breakpoint
-- The reverse charge only applies between VAT-registered businesses.
-- (The owner isn't exempt from forced row security, so lift it for this one statement.)
ALTER TABLE clients NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE clients SET kind = 'business' WHERE vat_treatment = 'reverse_charge';--> statement-breakpoint
ALTER TABLE clients FORCE ROW LEVEL SECURITY;
