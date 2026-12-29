CREATE TABLE "newsletters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"preview" text DEFAULT '' NOT NULL,
	"doc" jsonb NOT NULL,
	"button_label" text DEFAULT '' NOT NULL,
	"button_url" text DEFAULT '' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"broadcast_id" text,
	"sending_at" timestamp with time zone,
	"scheduled_for" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"recipients" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "newsletters_subject_len" CHECK (char_length("newsletters"."subject") between 0 and 200),
	CONSTRAINT "newsletters_preview_len" CHECK (char_length("newsletters"."preview") between 0 and 200),
	CONSTRAINT "newsletters_button_label_len" CHECK (char_length("newsletters"."button_label") between 0 and 50),
	CONSTRAINT "newsletters_button_url_len" CHECK (char_length("newsletters"."button_url") between 0 and 500),
	CONSTRAINT "newsletters_broadcast_len" CHECK (char_length("newsletters"."broadcast_id") between 1 and 100),
	CONSTRAINT "newsletters_status_known" CHECK ("newsletters"."status" in ('draft', 'sending', 'scheduled', 'sent')),
	CONSTRAINT "newsletters_doc_size" CHECK (char_length("newsletters"."doc"::text) <= 400000)
);
--> statement-breakpoint
ALTER TABLE "newsletters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "ours_only" ON "newsletters" AS PERMISSIVE FOR ALL TO "builderos_app" USING (nullif(current_setting('app.org_id', true), '') is null) WITH CHECK (nullif(current_setting('app.org_id', true), '') is null);--> statement-breakpoint
-- ── RLS applies to the owner too (see 0002) ──────────────────────────────────
ALTER TABLE "newsletters" FORCE ROW LEVEL SECURITY;
