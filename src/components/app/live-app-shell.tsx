import { Suspense } from "react";
import Link from "next/link";
import { PLAN_LABEL, planHas, type Feature } from "@/core/plans";
import { ROLE_LABELS, can } from "@/core/roles";
import { getEntitlement } from "@/server/plan";
import { showsAdminLink } from "@/auth/platform-admin";
import { getGuide } from "@/server/onboarding";
import { CompanyQuestions } from "./onboarding/company-questions";
import { Onboarding } from "./onboarding/onboarding";
import { unseenNews } from "@/db/roadmap";
import { SCREEN_FEATURE } from "./shell/screen-features";
import { UpgradePanel } from "./shell/upgrade";
import { requirePermission, withSession } from "@/auth/session";
import { hasProfile } from "@/db/platform";
import { shouldOfferSampleData } from "@/db/sample-data";
import { CompanySwitcher, UserMenu } from "./account";
import { AppShell } from "./app-shell";
import { CommandSearch } from "./shell/command-search";
import { NewMenu } from "./shell/new-menu";
import { NotificationBell } from "./shell/notification-bell";
import { quickActionsFor } from "./shell/quick-actions";
import type { AdminScreen } from "./routes";

/**
 * The admin app frame for real, signed-in pages. Resolves the session (redirecting to sign-in, company
 * selection or the employee app as needed) and fills the shell with the live company and user.
 */
export async function LiveAppShell({
  active,
  crumbs,
  children,
}: {
  active: AdminScreen;
  crumbs?: [string, string];
  children: React.ReactNode;
}) {
  const session = await requirePermission("app.office");
  const ent = await getEntitlement();
  const actions = quickActionsFor(session.role).filter((a) => !a.feature || planHas(ent.plan, a.feature));
  const locked = (Object.entries(SCREEN_FEATURE) as [AdminScreen, Feature][]).filter(([, f]) => !planHas(ent.plan, f)).map(([screen]) => screen);
  const lockedHere = SCREEN_FEATURE[active] && !planHas(ent.plan, SCREEN_FEATURE[active]) ? SCREEN_FEATURE[active] : null;
  const banner =
    ent.why === "trial" ? (
      <Link href="/app/settings/billing" className="rounded-full bg-brand/10 px-2.5 py-1 text-[12px] font-medium text-brand-ink hover:bg-brand/15">
        Pro trial: {ent.trialDaysLeft} day{ent.trialDaysLeft === 1 ? "" : "s"} left · Choose a plan
      </Link>
    ) : ent.pastDue ? (
      <Link href="/app/settings/billing" className="rounded-full bg-danger-soft px-2.5 py-1 text-[12px] font-medium text-danger">
        Payment failed · Update your card
      </Link>
    ) : ent.plan !== "pro" ? (
      <Link href="/app/settings/billing" className="rounded-full bg-surface px-2.5 py-1 text-[12px] font-medium text-ink-2 shadow-ring hover:text-ink">
        {PLAN_LABEL[ent.plan]} plan · Upgrade
      </Link>
    ) : null;
  const [offerSample, askCompany] =
    active === "dashboard" && !session.support && can(session.role, "settings.manage")
      ? await withSession(session, async (tx) => [await shouldOfferSampleData(tx, session.orgId), !(await hasProfile(tx, session.orgId))] as const)
      : [false, false];
  return (
    <AppShell
      active={active}
      account={{
        // Clerk's own menus belong to our admin's login, not the company being helped.
        company: session.support ? <div className="truncate p-1.5 text-[13px] font-semibold">{session.orgName}</div> : <CompanySwitcher />,
        news: session.support ? 0 : await withSession(session, (tx) => unseenNews(tx, session.orgId, session.memberId)),
        user: session.support ? (
          <div className="p-1.5 text-[12.5px]">
            <div className="font-medium">{session.memberName}</div>
            <div className="truncate text-[11.5px] text-subtle">{session.support.staff}</div>
          </div>
        ) : (
          <UserMenu
            name={session.memberName}
            roleLabel={ROLE_LABELS[session.role]}
            canOpenSettings={can(session.role, "settings.view")}
            platformAdmin={await showsAdminLink()}
          />
        ),
        crumbs: crumbs ?? (active === "dashboard" ? [session.orgName, "Dashboard"] : undefined),
        search: <CommandSearch actions={actions} />,
        bell: <NotificationBell />,
        newMenu: <NewMenu actions={actions} />,
        locked,
        banner,
        guide: session.support ? null : (
          <Suspense>
            <Onboarding
              guide={await getGuide()}
              autoTour={active === "dashboard"}
              offerSample={offerSample}
              askCompany={askCompany}
            />
          </Suspense>
        ),
      }}
    >
      {/* Companies that joined before we asked: a card they can answer or skip. */}
      {askCompany && !offerSample && (
        <section aria-label="About your company" className="border-b border-hairline bg-card px-4 py-4 lg:px-7">
          <h2 className="text-[14px] font-semibold">Tell us about your company</h2>
          <p className="mt-0.5 mb-3 text-ink-2">Four quick questions, so we can make Builder OS better for companies like yours.</p>
          <CompanyQuestions />
        </section>
      )}
      {lockedHere ? <UpgradePanel feature={lockedHere} /> : children}
    </AppShell>
  );
}
