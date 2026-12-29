# Integrations

All are optional. Without them the app still works: sending gives you a link to share yourself, and the logo is a link instead of an upload.

## Email: Resend

Used for quote and invoice emails to clients (with their portal link), automatic payment reminders, and alerts to your team when a client opens, comments on, accepts or declines a quote.

1. Create a Resend account, add your sending domain, and add the DNS records it gives you (SPF/DKIM).
2. Create an API key with "sending access".
3. In Vercel (Production, and Preview if you want previews to send real email):
   - `RESEND_API_KEY`: the key.
   - `EMAIL_FROM`: a verified address, e.g. `Builder OS <quotes@yourdomain.co.uk>`.
   - Optionally `APP_URL`: your production URL (links in emails). On Vercel it defaults to the production domain; anywhere else it must be set in production.

How messages look:
- Every message uses one template (`src/core/email-template.ts`): the company's name and brand colour, a heading, a button, and a plain-text version.
- Mail comes from the `EMAIL_FROM` address under the company's name, so clients see "Hale & Sons".
- Replies go to the team member who sent the quote.
- Team alerts go to whoever sent the quote, or to the company's Admins if that person has no email address. A client opening a quote triggers an alert only the first time they open each version.

Code: `src/server/email.ts` (sending), `src/server/notify.ts` (team alerts), `src/core/invoice-email.ts` (invoice and reminder wording).

## Marketing email and the newsletter: Resend

Our own marketing (guide downloads, the four follow-up tips, the newsletter) goes from a separate subdomain, so spam complaints about it don't count against the domain that sends customers' quotes. Until `MARKETING_EMAIL_FROM` is set, guides and tips use `EMAIL_FROM` and the newsletter can't be sent.

1. In Resend, add a domain such as `news.yourdomain.co.uk` (region: Ireland), and add the DNS records it gives you. Leave open and click tracking off: the privacy policy doesn't mention them.
2. Create an API key with "Full access" for the newsletter. It manages contacts, segments and broadcasts, which a "Sending access" key can't. Keep the quotes key as "Sending access".
3. In Vercel, for **Production only**, set `MARKETING_EMAIL_FROM` (e.g. `Builder OS <hello@news.yourdomain.co.uk>`) and `MARKETING_RESEND_API_KEY`, then redeploy. The Newsletter page in the owner admin says whether each part works.

How it works:
- Newsletters are written at `/admin/newsletter` and sent as Resend Broadcasts, which count towards the marketing plan (contacts), not the emails-per-day limit. Guides and tips are ordinary emails and do count towards it.
- `marketing_leads` is the real list: people who ticked the box and opened the link we emailed. Resend's "Builder OS newsletter" segment is a copy, matched before every send and in the daily job. Don't add people to that segment by hand: they'd be removed.
- An unsubscribe through Resend's link is picked up by the next match, and stops the tips too. One through our own link removes them from Resend straight away. No webhook is needed.
- Preview deployments never touch the list, even if the key is set there.

Code: `src/core/newsletter.ts` (content and layout), `src/server/newsletter.ts` (Resend), `src/db/newsletters.ts`.

## Payment reminders: Vercel Cron

Clients get an email about an unpaid invoice 3 days before it's due, on the day, then 3 and 7 days late. Each reminder goes out once at most. Reminders stop when the invoice is marked paid or cancelled, and a company can switch them off in Settings → Payments.

The same daily job also tells admins and office about team certificates (CSCS, Gas Safe, insurance) that expire within 30 days or have already expired: in the notification bell always, and by email when email is set up. Each certificate is mentioned once, until its date changes.

It also sends the sales pipeline's automation emails that are due that day. Same-day ones go out straight away, when the lead is added or moves stage. Each automatic email carries:
- an unsubscribe link (`/unsubscribe/{token}`);
- one-click `List-Unsubscribe` headers (`POST /api/unsubscribe/{token}`).

Leads who unsubscribe get no more automatic emails. Emails due while email wasn't set up are skipped once they're more than 3 days late, rather than sent late.

The day before each survey visit, the client gets a reminder with a link to move or cancel it.

The web enquiry form (`/enquire/{token}`, or embedded with `?embed=1`) needs nothing extra. It sends new enquiries into the pipeline and emails admins and office (once email is set up).

1. Generate a long random secret: `openssl rand -hex 32`.
2. In Vercel (Production only), set `CRON_SECRET` to it. Vercel Cron sends it as `Authorization: Bearer …`.
3. Email must be set up as above. Without `CRON_SECRET`, `/api/cron/reminders` answers 503.

The schedule is in `vercel.json` (08:00 UTC daily, which is 08:00 or 09:00 in the UK). To run it by hand:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/cron/reminders
```

It returns `{ companies, sent, failed, skippedNoEmail }`.

How it works:
- A `SECURITY DEFINER` lookup (`app_orgs_with_due_invoices`) finds companies with unpaid invoices due within 3 days. It returns company ids only.
- Each company is then handled inside its own tenant transaction.
- Each reminder is recorded (`invoice_reminders`) before the email is sent, so overlapping runs can't double-send. If Resend refuses one, that reminder is skipped rather than retried.

Code: `src/server/reminders.ts`, `src/app/api/cron/reminders/route.ts`.

## File storage: Bunny.net

Used for company logos, site and variation photos, project files and receipts.

1. In Bunny: create a **Storage Zone**. The region should be London (`uk`) to keep data in the UK.
2. Connect a **Pull Zone** to it. Its hostname (`https://….b-cdn.net`, or a custom one) is the CDN URL.
3. Nothing to set under the pull zone's Security: pages don't load files from it (see below).
4. In Vercel:
   - `BUNNY_STORAGE_ZONE`: the zone name.
   - `BUNNY_STORAGE_KEY`: Storage Zone → FTP & API Access → Password.
   - `BUNNY_STORAGE_HOST`: `uk.storage.bunnycdn.com` for London. The default is `storage.bunnycdn.com`, which is Falkenstein.
   - `BUNNY_CDN_URL`: the pull zone URL. It must be `https://`.

How files are handled:
- Pages show files through the app's own `/files/…` address, which reads them from storage with the same password that uploaded them. If a photo uploads, it shows, whatever the pull zone's settings. (Until December 2026 pages linked to the pull zone directly, and a wrong setting there showed every photo as missing.)
- Photos, project files and receipts need a signed link that stops working after about 12 hours; pages hand out fresh ones each time they load. Logos are public.
- Files are stored under `orgs/{companyId}/…` with random names, so a new upload always gets a new URL.
- Uploads are checked by their actual bytes (PNG, JPEG or WebP) and size. SVG is refused because it can carry scripts.
- Replacing or removing a logo deletes the old file.

If an upload fails with "The file couldn't be stored", the message ends with a code:
- **storage error 401**: Bunny refused the password, or the region is wrong.
  - `BUNNY_STORAGE_KEY` must be the zone's **Password** (FTP & API Access). It isn't the read-only password or the account API key.
  - `BUNNY_STORAGE_HOST` must match the zone's main region, e.g. `uk.storage.bunnycdn.com` for London, `storage.bunnycdn.com` for Falkenstein.
- **storage error 404**: the zone name is wrong. `BUNNY_STORAGE_ZONE` is the zone's name exactly as Bunny shows it.
- **storage unreachable**: the host name doesn't exist. It should look like `uk.storage.bunnycdn.com`.

**Photos not showing?** Go to Settings → Company → **Check file storage**. It uploads a test photo, reads it back the way pages do, and says what to change. A read-only or wrong-region password is the usual cause.

Vercel's logs (Logs, filter "Bunny") show the same explanation for failed uploads. Settings pasted with spaces, a trailing slash or an `https://` prefix are tidied automatically. After changing a setting, redeploy.

Code: `src/server/storage.ts`, `src/core/files.ts`.

## Reading receipts: Claude (optional)

With an Anthropic API key, picking a receipt photo or PDF (office expense form, or "Add a receipt" in the site app) fills in the shop, what was bought, the date, the total and the VAT. People check it before saving; anything they've already typed is kept. Without the key, the forms work as before.

1. Create an API key at console.anthropic.com (Settings → API keys) and add some credit.
2. In Vercel, set `ANTHROPIC_API_KEY` (Production and Preview), then redeploy.

Each receipt is one request to Claude (`claude-opus-5-5`, low effort); the photo is shrunk in the browser first. If Claude declines a request, the API retries it on a fallback model (`fallbacks: "default"`). Nothing is stored by the reader itself: the file is sent once to read it, and uploaded to Bunny as usual when the expense is saved.

Code: `src/server/receipt-reader.ts`, `src/app/receipt-actions.ts`, `src/components/receipt-reader.ts`.

## Reading uploaded contracts: any AI service (optional)

Uploading a contract (Contracts → Upload yours) turns a Word file or PDF into a template. Our own code reads the wording. An AI model then only says which lines are headings and which exact words are the client's name, the price and so on; it never writes any contract text. Without a key, or when the service is busy, people still get their wording and add those details themselves.

The defaults use Groq, which has a free plan and hosts open models:

1. Create an account at console.groq.com and make an API key.
2. In its data controls, turn on Zero Data Retention, because contracts hold people's names and addresses. Read Groq's terms and its data processing agreement first.
3. In Vercel, set `AI_API_KEY` (Production and Preview), then redeploy.

Free plans limit requests per minute and per day. When one model is over its limit, the next in `AI_MODEL` is tried.

**Changing model or service** needs no code. Any service with an OpenAI-compatible `/chat/completions` works:

| Setting | Default | What it is |
| --- | --- | --- |
| `AI_API_KEY` | none | The service's key |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` | The service's address |
| `AI_MODEL` | `openai/gpt-oss-120b,openai/gpt-oss-20b` | Models, first choice first |
| `AI_VISION_MODEL` | none | A model that sees pictures, for scans and photos |

If you change service, update `SUBPROCESSORS` and the date in `src/lib/content/legal.ts`, and tell customers first.

Emails, phone numbers, sort codes and account numbers are removed before anything is sent, except from pictures. The uploaded file isn't stored.

Code: `src/server/ai.ts` (the service), `src/server/contract-reader.ts` (Word and PDF), `src/core/contracts/import.ts` (the prompt, and applying the answer).

## Client portal sign-in

With email set up, the client portal asks clients to confirm their email the first time they open it on a new phone or computer (a 6-digit code, emailed). The device is then remembered for 90 days. Buttons in quote, variation and invoice emails sign them in with one tap: each link works once, within a week. Clients can always find their portal at `/portal` by entering their email address; put it on the company website as "Client login".

- It needs email (`RESEND_API_KEY`, `EMAIL_FROM`). Without it, the private link alone opens the portal, as before.
- Clients with no email address on file also open it with the link alone.
- Admins can turn it off in Settings → Company → Client portal sign-in. On a client's page, "Sign out everywhere" ends every remembered device.

## Online survey booking

Turn it on under Pipeline → Online booking. Set how long a visit takes, the travel time between visits, notice, how far ahead people can book, and (optionally) the postcode areas you cover. Then give each surveyor their weekly hours.

- After the web enquiry form, people in your areas can book straight away.
- Add `{{booking_link}}` to an automation email, or copy the booking link from a lead's page, to invite anyone else.
- The client gets a confirmation with a calendar invite (`.ics`), and a reminder the day before (from the daily job). They can move or cancel it from the same link.
- The surveyor gets a notification. The visit shows on the lead, in the calendar and in their site app (with directions and a call button).
- The office can move or cancel any visit from the lead's page, or book one at any time with anyone.

## Plans and online payments: Stripe

**Online payment of clients' invoices is switched off** (`CLIENT_ONLINE_PAYMENTS` in `src/core/plans.ts`): clients pay by bank transfer. Everything below about connected accounts applies only if it's switched on again.

**Changing the Pro price after the launch offer:** set `PLAN_PRICE_PENCE.pro` in `src/core/plans.ts` (the yearly price follows: 10 months), then press the button under "Plans in Stripe" in the owner admin, or run `pnpm stripe:setup`. It makes a new price for new subscribers; existing ones keep the price they signed up at.

Two separate things, both through Stripe:
- **Plans.** Companies subscribe to Essentials (£49 a month) or Pro (£89 a month for the first 100 companies, then £119), plus VAT, or yearly for the price of 10 months, by Stripe Checkout, and manage cards, invoices and cancelling in Stripe's billing portal (Settings → Plan & billing). New companies get 14 days of Pro with no card; after that, without a subscription, they're on Free: 3 sent quotes a month, 25 library items, 1 user, quote links and e-signature. Screens their plan doesn't include show what it would unlock instead.
- **Clients paying invoices online.** Each company connects its own Stripe account (Settings → Payments → Take payments online, Stripe Express). Invoice emails and the portal then get a "Pay now" button. The money goes straight to the company's account (a direct charge); Builder OS takes no fee. The invoice is marked paid automatically and admins and office are notified. Bank transfer still works as before.

Setup:
1. In Stripe, set up Connect (Platform, Express accounts, UK).
2. With `STRIPE_SECRET_KEY` in `.env.local`, run `pnpm stripe:setup`. It creates the two products and their monthly and yearly GBP prices (found by lookup keys such as `builderos_essentials_monthly` and `builderos_pro_yearly`, so no price ids to copy) and a billing portal configuration. Run it once in test mode and once with the live key.
3. Add two webhook endpoints, both to `https://<your-domain>/api/webhooks/stripe`:
   - **Your account:** `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `checkout.session.completed`.
   - **Connected accounts:** `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `account.updated`, `charge.refunded` (a full refund marks the invoice unpaid again; a part refund just tells the office).
4. In Vercel:
   - `STRIPE_SECRET_KEY`: the secret (or restricted) key.
   - `STRIPE_WEBHOOK_SECRET`: the signing secret of the "your account" endpoint.
   - `STRIPE_CONNECT_WEBHOOK_SECRET`: the signing secret of the "connected accounts" endpoint.
   - Optional `STRIPE_PORTAL_CONFIGURATION`: the id `pnpm stripe:setup` printed (otherwise your default portal settings are used).
   - Optional `STRIPE_AUTOMATIC_TAX=1` once Stripe Tax is set up with your VAT registration.
   - `PLATFORM_ADMIN_EMAILS`: comma-separated emails of the website owner's team. They get the owner admin area at `/admin`, outside every company (a gauge icon by their name in the app links to it): customers by plan, MRR and its movements, churn, trial conversion, daily and monthly active users, and each company's usage, with complimentary Pro switches. It checks the signed-in user's verified email, then asks for a code from an authenticator app (Google Authenticator, Microsoft Authenticator and so on), so it has two-step verification on Clerk's free plan. The first visit shows a QR code to scan; after that the code is asked for every 12 hours on each browser (or sooner with Lock admin). The key is kept in the Clerk user's private metadata (`adminTotp`), which only our server can read. Lost phone: in the Clerk dashboard open the user, Metadata, Private, delete `adminTotp`, and set the app up again at `/admin`. Set it up as soon as you add yourself, so nobody else can. A login with Clerk's own two-step (paid plans) skips the code. Set `PLATFORM_ADMIN_ALLOW_NO_2FA=1` only in development. Everyone else gets a 404. It works without Stripe too.
5. Payment methods for clients (card, Pay by Bank, Apple Pay and so on) follow the platform's Connect payment method settings in Stripe.

Without `STRIPE_SECRET_KEY`, the plan page shows plans but can't take payment, and online invoice payments stay off.

How it works:
- Webhooks are verified with either signing secret. The app doesn't trust the event body: it re-fetches the subscription or account from Stripe and stores what Stripe says. Returning from Checkout does the same, so the page is right even before the webhook lands.
- A client payment is accepted only if the connected account is the company's own and the amount equals the invoice. The same payment twice changes nothing.

Code: `src/core/plans.ts` (plans and features), `src/server/stripe.ts`, `src/server/stripe-events.ts`, `src/app/api/webhooks/stripe/route.ts`, `src/db/billing.ts`, `scripts/stripe-setup.ts`.

## Accounting: Xero

Companies on Essentials or Pro connect their own Xero organisation (Settings → Xero, Admins only). Then:
- **Invoices go to Xero as they're raised.** The client becomes a contact (our client id is its ContactNumber, so it's always found again; an existing contact with the same email or name is reused), every line goes across net with our VAT to the penny, on the chosen sales account, with Xero's UK tax type: `OUTPUT2`, `RROUTPUT`, `ZERORATEDOUTPUT`, or `DRCHARGESUPPLY20` / `DRCHARGESUPPLY5` under the domestic reverse charge (`NONE` if the Xero organisation isn't VAT registered). The invoice number is ours (with an optional prefix, set to `BOS-` automatically when Xero already has its own INV-0001), the reference is the quote, and each line is tagged with the job in a "Jobs" tracking category (made at connect time if there's room).
- **Payments both ways, never twice.** Marked paid here: a payment is recorded in Xero against the chosen bank account (online payments against a Stripe account, so the Stripe payout isn't counted again). Marked unpaid: our payment is removed. Voided: voided in Xero (a draft is deleted). Paid in Xero (bank reconciliation): marked paid here, by webhook and a daily check. Every step reads Xero's copy first, so a retry or a lost reply never duplicates anything.
- **Reports.** Reports → Xero figures shows cash in the bank, the last 12 months' profit, money owed and profit per job (Profit and Loss by the Jobs tracking category, so costs entered in Xero count too).
- **Queue and log.** Each change queues a job that runs straight away (`after()`), retries with backoff (1, 5, 30 minutes, 2 and 12 hours) when Xero is down or rate-limited, and stops with a plain-English explanation when someone has to act (reverse charge rates switched off in Xero, a lock date, a number clash). Settings → Xero shows the log with Retry. The daily cron retries what's due and checks unpaid invoices against Xero.

Setup:
1. At developer.xero.com, create a **Web app**. Redirect URI: `https://<your-domain>/api/xero/callback` (add `http://localhost:3000/api/xero/callback` for development).
2. Set `XERO_CLIENT_ID` and `XERO_CLIENT_SECRET` in Vercel. The app asks for granular scopes (`offline_access accounting.contacts accounting.invoices accounting.payments accounting.settings accounting.reports.profitandloss.read accounting.reports.banksummary.read`, plus `openid profile email`); apps made after 2 March 2026 can't use the old broad ones.
3. Webhooks: in the Xero app, add `https://<your-domain>/api/webhooks/xero` with the **Invoices** event, and set `XERO_WEBHOOK_KEY` to its signing key. Xero's "Intent to receive" check then passes (200 for a good signature, 401 otherwise, empty bodies).
4. Optional: `XERO_TOKEN_KEY` (64 hex characters) to encrypt stored tokens; otherwise a key derived from `APP_SECRET` is used. Changing either means companies connect again.
5. Xero pricing (from 2 March 2026): the free Starter tier allows 5 connections; Core (about AUD 35 a month) 50; Plus (about AUD 245) 1,000, with app certification. Webhooks keep the data we read (egress) small.

Tokens: access tokens last 30 minutes, refresh tokens 60 days unused. Each refresh replaces the refresh token, so refreshing happens under a row lock and the new token is saved before anything else can fail. If Xero rejects it, the connection shows "Needs connecting again" and nothing is lost: the queue waits.

Code: `src/core/xero.ts` (payloads, VAT codes, errors, report parsing), `src/server/xero/*` (client, setup, sync, reports, daily run), `src/db/xero.ts`, `src/app/api/xero/callback`, `src/app/api/webhooks/xero`, `src/app/app/settings/xero`, migration 0025.

## Accounting: QuickBooks Online

The same service as Xero, on the same plans (Settings → QuickBooks, Admins only). A company connects one or the other, never both. Until live keys are set, the website, help and app say it's coming soon; `QUICKBOOKS_LIVE` (`src/core/quickbooks-live.ts`) is fixed at build time, so **redeploy after adding or changing the keys**.

How it differs from Xero:
- **Jobs are sub-customers** (`Job: true`) under the client, and invoices go on the job. If QuickBooks refuses one, the invoice goes on the client.
- **VAT codes are found by name** in each company's own list: `20.0% S`, `5.0% R`, `0.0% Z`, and `20.0% RC CIS` / `5.0% RC CIS` under the domestic reverse charge. QuickBooks works the VAT out; a difference of a penny a line or less is corrected, anything more stops with an explanation.
- **Numbers are kept only if the company has Custom transaction numbers on.** Settings warns when it's off.
- **Repeats are safe**: every create carries a `requestid`, and we look for the invoice number first.
- Voided invoices have a zero balance like paid ones, so `isPaid` never trusts the balance alone.
- Links remember which QuickBooks company (`realm_id`) they belong to: its ids are small numbers that repeat between companies. `realm_id` holds a keyed fingerprint (`realmKey`), and the id itself is encrypted in `realm_sealed`.

Setup:
1. At developer.intuit.com, create an app with the **QuickBooks Online Accounting** scope (My Hub, App dashboard). It has **Development** (sandbox) and **Production** settings, each with its own keys, redirect URIs and webhooks.
2. Settings, Redirect URIs, on both: `https://<your-domain>/api/quickbooks/callback` (add `http://localhost:3000/api/quickbooks/callback` to Development).
3. **Test first.** The sandbox company you're given is American. Under My Hub, Sandboxes, add a **QuickBooks Online Plus** one for the **United Kingdom**. On a preview deployment or locally, set the Development keys as `QUICKBOOKS_CLIENT_ID` and `QUICKBOOKS_CLIENT_SECRET`, plus `QUICKBOOKS_ENVIRONMENT=sandbox`. Check: a 20% invoice, a 5% one, a reverse charge one, a payment each way, a void, a client who already exists, and connecting, disconnecting and connecting again.
4. For production keys, fill in App Details and the App Assessment Questionnaire (Keys and credentials, Production, Compliance); the keys appear once it's approved. It asks for: licence agreement `/terms`, privacy policy `/privacy`, host domain, launch and connect/reconnect URL `/app/settings/quickbooks`, and disconnect URL `/integrations/quickbooks/disconnected`. Listing in the QuickBooks App Store isn't needed. Intuit reviews every app's security once a year.
5. Webhooks, Production: endpoint `https://<your-domain>/api/webhooks/quickbooks`, for **Invoice** and **Payment**. Set `QUICKBOOKS_WEBHOOK_TOKEN` to its verifier token. Without it, payments still arrive with the daily check.
6. Set the production keys in Vercel, without `QUICKBOOKS_ENVIRONMENT`, and redeploy.
7. Optional: `QUICKBOOKS_TOKEN_KEY` (64 hex characters) to encrypt stored tokens; otherwise a key derived from `APP_SECRET` is used. Changing either means companies connect again.

Tokens: access tokens last an hour. Refresh tokens change about daily and stop after about 100 days without use, so the daily job refreshes any connection that has been quiet for a week. Companies have to connect again at least every five years.

Checked against Intuit's developer guides on 28 December 2026 (developer.intuit.com/llms-full.txt has them all as text). They don't cover two things, so watch them in the sandbox: the RC CIS code names, and whether QuickBooks lets the odd penny of VAT be corrected (it refuses for read-only rates; we then leave its figure and note it). When asking Intuit for help, give the `intuit_tid` from our logs.

Not yet run against a real QuickBooks company: the tests use a stand-in (`src/server/quickbooks/sync.db.test.ts`), so do step 3 before going live.

Code: `src/core/quickbooks.ts`, `src/server/quickbooks/*`, `src/server/books.ts` (tells whichever package is connected), `src/db/quickbooks.ts`, `src/app/api/quickbooks/callback`, `src/app/api/webhooks/quickbooks`, `src/app/app/settings/quickbooks`, migration 0037.

## Private files

Photos, project files and receipts open only through signed links that expire (`privateUrl` in `src/server/storage.ts`). There's nothing to set up. To also close the old, permanent CDN addresses, add an Edge Rule in Bunny on the pull zone that blocks every request.

## Error monitoring: Sentry

Crashes in pages, server actions, API routes and the browser are reported to Sentry, along with our own logged failures (an email that couldn't be sent, a sync that failed). Sentry emails you about each new problem, usually before a customer notices.

1. Create a Sentry project (platform: Next.js). If you want, choose its EU data region.
2. In Vercel, set `NEXT_PUBLIC_SENTRY_DSN` (and `SENTRY_DSN`, the same value) to the project's DSN.
3. Optional, for readable stack traces: `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` let builds upload source maps.
4. In Sentry, check Alerts → "Send a notification for new issues" goes to you.

No personal data is sent: no user details, cookies, headers, request bodies or query strings, and portal, booking and unsubscribe tokens in page addresses are masked (`src/lib/monitoring.ts`). Browser reports go through our own `/monitoring` route, so ad blockers don't drop them. Without a DSN, nothing is sent.

## Uptime

- `GET /api/health` answers 200 with `{ ok: true }` when the app is up and can reach its database, and 503 when it can't. Point an uptime monitor at it (Better Stack, UptimeRobot or similar; every minute, alert by email or SMS).
- **Daily job heartbeat.** Create a heartbeat check in the same monitor (expect one ping a day, with a few hours' grace) and set `CRON_HEARTBEAT_URL` to its URL. The daily job pings it when it finishes, so you hear if reminders stop going out.
- **Free backstop.** The GitHub workflow `.github/workflows/uptime.yml` checks `/api/health` and the home page every hour (a private repository has a monthly allowance of minutes). Set the repository variable `PRODUCTION_URL` (Settings → Secrets and variables → Actions → Variables). A failed run emails whoever last changed the workflow.

## Search engines (SEO)

The public website is set up for Google with nothing to install:

- `/sitemap.xml` lists every public page (home, features, pricing, free tools, help articles, blog, legal pages). `/robots.txt` keeps crawlers out of the app, site app, admin, client portal and other private links, and points them at the sitemap. Preview deployments ask not to be crawled at all.
- Every public page has a title, description, canonical link (always the live address) and a share card (`opengraph-image` files: a default one, plus one for the tools hub and each tool). The favicon is `src/app/icon.tsx`.
- Structured data (schema.org JSON-LD, built in `src/lib/seo.ts`): Organization, WebSite and SoftwareApplication with each plan as an offer on the home page; FAQ and offers on pricing; TechArticle and breadcrumbs on help articles; BlogPosting on the blog; WebApplication, breadcrumbs and FAQ on every free tool.
- Optional `NEXT_PUBLIC_SITE_URL` changes the address used in all of the above (it defaults to `https://www.builder-os.co.uk`).
- Google Search Console: add the domain (the DNS method needs no code), then submit `https://www.builder-os.co.uk/sitemap.xml`. To use the HTML tag method instead, set `GOOGLE_SITE_VERIFICATION` to the tag's content value and redeploy.

Free tools live at `/tools` (`src/lib/content/tools.ts` lists them; the sums are in `src/core/tools`, with tests). To add one: add it to `TOOLS`, write its sums in `src/core/tools` with tests, its calculator in `src/components/tools`, and a page plus `opengraph-image.tsx` under `src/app/(marketing)/tools/<slug>`. It then appears in the hub, footer, sitemap and "more free tools" automatically. Tax figures (CIS rates, the reverse charge rules, the £90,000 VAT threshold) are as of October 2026: check them when HMRC changes the rules and update each tool's `updated` date.

**Website cost estimator.** `/tools/renovation-cost-calculator` is the public version (typical 2026 UK prices by region, in `src/core/estimator.ts`). Any company can put its own on its website: Settings, Website estimator (all plans). It sets the projects offered, its area, a price adjustment or its own prices, and gives a link and an embed snippet (an iframe that resizes itself, plus a visible "Cost estimator by Builder OS" link). Pages under `/estimate/` may be framed by any https site, like `/enquire/`. "Ask for a quote" re-prices the project on the server, emails the company's Admins and office, and on Pro creates a pipeline lead (source "website", detail "Cost estimator"). Review the typical prices once a year.

Figures to keep current:
- **Late payment interest:** add a row to `REFERENCE_RATES` in `src/core/tools/late-payment.ts` each January and July (the Bank of England base rate on 31 December and 30 June). Debts that became late after the last row show a "check the rate" note.
- **Day rate tax estimate:** `TAX_2026` in `src/core/tools/day-rate.ts` (the thresholds are frozen until April 2031; change the rates if a Budget does).
- **Retention page:** the Commercial Payments Bill section describes the bill as it stood in October 2026. Update it when the bill becomes law.

The quote and invoice templates run entirely in the browser: drafts and the logo are kept in the visitor's own browser storage and never sent to us.

## Security settings

- `APP_SECRET`: a long random value (`openssl rand -hex 32`) that signs public form tokens and keys the rate-limit counters. Without it, one is derived from `CLERK_SECRET_KEY`. If you set it later, open forms need a reload.
- **Rate limits and bots.** Public forms and actions are rate-limited per visitor (IP address) and per target (email address): enquiries, "find my portal", sign-in codes and links, bookings, portal comments and decisions, paying online, and reading receipts. Counters live in Postgres (`rate_limits`) and only hold hashes. The enquiry form and "find my portal" also carry a signed token from when the page was served. Instant or forged submissions, the hidden honeypot field, and messages full of links are dropped quietly, without telling the bot.
- **Headers.** Every response sends HSTS, `X-Content-Type-Options: nosniff`, a strict referrer policy and a permissions policy. Pages can't be framed by other sites, except the web enquiry form and cost estimator, which are meant to be embedded. The Content Security Policy, breach plan and regular checks are in `security.md`.
- In production, links in emails always use `APP_URL` (or Vercel's production domain), never the request's host.

## Privacy (UK GDPR)

- `/privacy` and `/cookies` are linked from the site footer. Builder OS sets only strictly necessary cookies; a one-time notice says so.
- **Before launch**, check the company details in `src/core/company.ts` against Companies House, and add the ICO registration number to `src/lib/content/legal.ts`. Also check the sub-processor list matches the services you've switched on.
- Admins can download everything their company holds from Settings → Company → **Export all data** (a ZIP of JSON and CSV files). Any client's data, for answering their request, comes from **Export data** on that client's page. Exports leave out sign-in codes and sessions, and blank any token or secret. Spreadsheet cells can't run as formulas.
