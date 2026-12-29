import { timingSafeEqual } from "node:crypto";
import { sweepRateLimits } from "@/db";
import { appOrigin } from "@/server/origin";
import { runAutomations } from "@/server/automations";
import { runMarketingEmails } from "@/server/magnets";
import { syncList } from "@/server/newsletter";
import { runCertificateReminders, runReminders, runRetentionReminders } from "@/server/reminders";
import { runSurveyReminders } from "@/server/surveys";
import { runQuickBooksDaily } from "@/server/quickbooks/daily";
import { runXeroDaily } from "@/server/xero/daily";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * The daily run: payment reminders to clients, expiring team certificates and retention that has fallen due to the office, and the
 * pipeline's automation emails due today, reminders for tomorrow's survey visits, our own follow-up emails to people who asked for them, and the Xero and QuickBooks catch-up. Vercel Cron calls this (vercel.json) with `Authorization: Bearer $CRON_SECRET`;
 * anything else is refused. Without CRON_SECRET the endpoint is off.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "Reminders aren't set up (CRON_SECRET is missing)." }, { status: 503 });
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const origin = await appOrigin();
  const payments = await runReminders(origin);
  const certificates = await runCertificateReminders(origin);
  const retention = await runRetentionReminders(origin);
  const automations = await runAutomations(origin);
  const surveys = await runSurveyReminders(origin);
  // First, so anyone who unsubscribed from a newsletter is off the list before today's tips go.
  const newsletter = await syncList(45_000).catch((error) => ({ error: error instanceof Error ? error.message : "failed" }));
  const marketing = await runMarketingEmails(origin).catch((error) => ({ error: error instanceof Error ? error.message : "failed" }));
  const xero = await runXeroDaily().catch((error) => ({ error: error instanceof Error ? error.message : "failed" }));
  const quickbooks = await runQuickBooksDaily().catch((error) => ({ error: error instanceof Error ? error.message : "failed" }));
  const rateLimitsSwept = await sweepRateLimits().catch(() => 0);
  const result = { ...payments, certificates, retention, automations, surveys, newsletter, marketing, xero, quickbooks, rateLimitsSwept };
  await heartbeat(result);
  return Response.json(result);
}

/**
 * Tell the uptime monitor the daily job ran (CRON_HEARTBEAT_URL, e.g. a Better Stack heartbeat or a
 * healthchecks.io check). If it doesn't hear from us by its deadline, it alerts: the job stopped running.
 */
async function heartbeat(result: object) {
  const url = process.env.CRON_HEARTBEAT_URL?.trim();
  if (!url?.startsWith("https://")) return;
  try {
    await fetch(url, { method: "POST", body: JSON.stringify(result), headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(5_000) });
  } catch (error) {
    console.error("Cron heartbeat failed", error instanceof Error ? error.message : error);
  }
}
