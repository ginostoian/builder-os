# Security

What protects Builder OS, who checks it, and what to do if something goes wrong. Settings are in
`integrations.md` (Security settings); how companies are kept apart is in `database.md` (Security model).

## Reporting a problem

`/.well-known/security.txt` sends people to hello@builder-os.co.uk. Reply within two working days. Renew the
file's `Expires` date each December.

## If there's a breach

A breach is any loss, change or sharing of personal data that shouldn't have happened, including by accident.
Start a written log at once: what happened, when, who knew, what was done.

1. **Stop it** (first hour). Turn off the affected feature or roll back in Vercel. Replace any key that may have leaked: Clerk, Neon, Stripe, Resend, Bunny, Xero, QuickBooks, `APP_SECRET`. Changing `APP_SECRET` ends admin and support sessions and means Xero and QuickBooks need connecting again. End everyone's sessions in Clerk if logins are involved.
2. **Keep the evidence.** Save Vercel, Neon, Clerk and Sentry logs before they expire.
3. **Work out who's affected** (first day): which companies, what kind of data, how many people.
4. **Tell people.**
   - **The companies affected**: without undue delay. Their clients' data is theirs and we only look after it, so they decide whether to tell the ICO and their clients. Give them the facts they need.
   - **The ICO**: within 72 hours of finding out, where it's data we're responsible for (our own customers' accounts), unless it's unlikely to put anyone at risk. ico.org.uk/for-organisations/report-a-breach. Tell the people themselves too if the risk to them is high.
   - **Intuit** (QuickBooks): straight away, if QuickBooks data or keys are involved. help.developer.intuit.com/s/contactsupport. Check the other services' terms too.
5. **Afterwards**: write down the cause and the fix, and add a test for it.

This is a working plan, not legal advice.

## Regular checks

| When | What |
| --- | --- |
| Every day | The "Security check" workflow looks for known serious problems in what the live app runs |
| Every week | Dependabot opens pull requests for updates |
| Critical warning | Fix and release within 48 hours |
| Every year | Independent penetration test, Intuit's review, this page and `security.txt` |

## Script protection (Content Security Policy)

- Signed-in pages (`/app`, `/m`, `/admin`, sign-in and sign-up): only scripts with that visit's one-time code run. Set in `src/proxy.ts`.
- Public pages are built once, so they can't carry a one-time code. They only load scripts from us. Set in `next.config.ts`.
- Adding an outside service that runs in the browser means adding it to both.
- A new inline script in the root layout needs its fingerprint in `src/proxy.ts`, like the dark mode one.
