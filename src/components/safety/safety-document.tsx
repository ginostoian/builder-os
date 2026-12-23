import { SAFETY_LABEL, riskBand, riskScore, type SafetySnapshot } from "@/core/safety";
import { longDate } from "@/core/quote-snapshot";
import { cn } from "@/lib/utils";

const BAND = { low: "bg-success-soft text-success", medium: "bg-warning-soft text-warning", high: "bg-danger-soft text-danger" };

export function RiskPill({ likelihood, severity }: { likelihood: number; severity: number }) {
  const score = riskScore(likelihood, severity);
  const band = riskBand(score);
  return <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap", BAND[band])}>{{ low: "Low", medium: "Medium", high: "High" }[band]} ({score})</span>;
}

/** An issued safety document as the team reads and signs it: on a phone, on screen or on paper. */
export function SafetyDocument({ snapshot: s, issuedAt }: { snapshot: SafetySnapshot; issuedAt: Date }) {
  const c = s.content;
  // The emergency details belong at the top: nobody should have to look for them.
  const sections = [...c.sections].filter((x) => x.body).sort((a, b) => Number(b.key === "emergency") - Number(a.key === "emergency"));
  return (
    <article className="flex flex-col gap-5 leading-[1.55]">
      <header>
        <p className="text-[12.5px] text-subtle">
          {SAFETY_LABEL[s.kind]} · Version {s.version}
        </p>
        <h1 className="mt-1 text-xl font-semibold tracking-[-0.02em]">{s.title}</h1>
        <p className="mt-1 text-ink-2">{[s.project.siteAddress, `for ${s.project.client}`].filter(Boolean).join(", ")}</p>
        <p className="text-subtle">
          Issued by {s.issuedBy}, {s.company}, on {longDate(issuedAt)}
        </p>
      </header>
      {sections.map((x) => (
        <section key={x.key} className={cn(x.key === "emergency" && "rounded-[10px] bg-danger-soft px-4 py-3")}>
          <h2 className="font-semibold">{x.title}</h2>
          <p className="mt-0.5 whitespace-pre-line">{x.body}</p>
        </section>
      ))}
      {c.steps.length > 0 && (
        <section>
          <h2 className="font-semibold">How we&apos;ll do it</h2>
          <ol className="mt-1 list-decimal pl-5">
            {c.steps.map((x, i) => (
              <li key={i} className="py-0.5 pl-1">
                {x}
              </li>
            ))}
          </ol>
        </section>
      )}
      {c.ppe.length > 0 && (
        <section>
          <h2 className="font-semibold">Protective gear</h2>
          <p className="mt-0.5">{c.ppe.join(" · ")}</p>
        </section>
      )}
      <section>
        <h2 className="font-semibold">Risks and what we do about them</h2>
        <ul className="mt-2 flex flex-col gap-2.5">
          {c.hazards.map((x, i) => (
            <li key={i} className="break-inside-avoid rounded-[10px] px-4 py-3 shadow-ring">
              <div className="font-medium">{x.title}</div>
              {x.who && <div className="text-[12.5px] text-subtle">Who could be hurt: {x.who}</div>}
              <ul className="mt-1.5 list-disc pl-5">
                {x.controls.split("\n").filter(Boolean).map((line, j) => (
                  <li key={j}>{line}</li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-subtle">
                Before <RiskPill likelihood={x.likelihood} severity={x.severity} /> With these in place <RiskPill likelihood={x.residualLikelihood} severity={x.residualSeverity} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[12px] text-subtle">Score is how likely (1 to 5) times how bad (1 to 5). Up to 5 is low, up to 12 medium, over 12 high.</p>
      </section>
    </article>
  );
}

export function SafetySignatures({ signatures }: { signatures: { id: string; fullName: string; company: string | null; signedAt: Date }[] }) {
  if (signatures.length === 0) return <p className="text-subtle">Nobody has signed this version yet.</p>;
  return (
    <ul className="grid gap-x-6 sm:grid-cols-2 print:grid-cols-2">
      {signatures.map((s) => (
        <li key={s.id} className="flex items-baseline justify-between gap-3 border-b border-hairline py-2">
          <span className="min-w-0">
            <span className="font-signature text-[19px]">{s.fullName}</span>
            <span className="block text-[12px] text-subtle">{[s.fullName, s.company].filter(Boolean).join(", ")}</span>
          </span>
          <span className="flex-none text-[12px] text-subtle">{s.signedAt.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" })}</span>
        </li>
      ))}
    </ul>
  );
}
