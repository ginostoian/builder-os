import * as React from "react";
import { CompanyMark } from "@/components/portal/quote-document";
import type { BlockData, ContractSnapshot } from "@/core/contracts/contract";
import { contractCancellationForm, contractCancellationNotice, stageDue } from "@/core/contracts/contract";
import type { Block, ContractDoc, Inline, List } from "@/core/contracts/doc";
import { FIELDS, type BlockKey, type FieldKey } from "@/core/contracts/fields";
import { formatGBP } from "@/core/money";
import { longDate } from "@/core/quote-snapshot";

const KIND: Record<string, string> = { pc_sum: "PC sum", provisional: "Provisional sum" };
const qty = (n: number) => String(Number(n.toFixed(3)));

export type ForBlocks = Pick<ContractSnapshot, "company" | "client" | "project" | "quote"> & { blocks: BlockData };

/** A section made from the quote. The same in the editor, the portal and on paper. */
export function QuoteBlockView({ block, data, signedAt }: { block: BlockKey; data: ForBlocks; signedAt?: Date }) {
  if (block === "scope" && data.blocks.scope) {
    const { sections, totals } = data.blocks.scope;
    return (
      <table className="contract-table">
        <tbody>
          {sections.map((s) => (
            <React.Fragment key={s.id}>
              <tr>
                <th scope="row">{s.name}</th>
                <th className="tabular">{formatGBP(s.total)}</th>
              </tr>
              {s.lines.map((l) => (
                <tr key={l.id}>
                  <td>
                    {l.name}{" "}
                    <span className="text-subtle">
                      ({qty(l.qty)} {l.unit}
                      {KIND[l.kind] ? `, ${KIND[l.kind]}` : ""})
                    </span>
                    {l.note && <div className="text-[12.5px] whitespace-pre-line text-ink-2">{l.note}</div>}
                  </td>
                  <td className="tabular">{formatGBP(l.total)}</td>
                </tr>
              ))}
            </React.Fragment>
          ))}
          {(
            [
              ["Before VAT", totals.net],
              ["VAT", totals.vat],
              ["Total", totals.total],
            ] as const
          ).map(([label, amount]) => (
            <tr key={label} className={label === "Total" ? "font-semibold" : undefined}>
              <td className="text-right">{label}</td>
              <td className="tabular">{formatGBP(amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  if (block === "payments" && data.blocks.payments)
    return (
      <table className="contract-table">
        <tbody>
          {data.blocks.payments.map((p) => (
            <tr key={p.id}>
              <td>
                {p.label} <span className="text-subtle">({stageDue(p)})</span>
              </td>
              <td className="tabular">{formatGBP(p.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (block === "cancellation" && data.blocks.cancellation)
    return (
      <div>
        {contractCancellationNotice(data, signedAt).map((n) => (
          <React.Fragment key={n.heading}>
            <h3>{n.heading}</h3>
            <p className="whitespace-pre-line">{n.body}</p>
          </React.Fragment>
        ))}
        <div className="mt-3 rounded-lg bg-surface px-4 py-3 print:break-inside-avoid">
          <h3 className="!mt-0">Cancellation form</h3>
          <p className="text-[12.5px] text-subtle">Only fill this in if you want to cancel.</p>
          <p className="text-[12.5px] whitespace-pre-line">{contractCancellationForm(data)}</p>
        </div>
      </div>
    );
  return null;
}

type Values = Partial<Record<FieldKey, string | null>>;
function Words({ content, values }: { content?: Inline[]; values: Values }) {
  return (content ?? []).map((n, i) => {
    if (n.type === "hardBreak") return <br key={i} />;
    if (n.type === "field") return values[n.attrs.key] ? <React.Fragment key={i}>{values[n.attrs.key]}</React.Fragment> : <mark key={i}>{FIELDS[n.attrs.key].label}</mark>;
    return (n.marks ?? []).reduce<React.ReactNode>((inner, m) => (m.type === "bold" ? <strong>{inner}</strong> : m.type === "italic" ? <em>{inner}</em> : <u>{inner}</u>), <React.Fragment key={i}>{n.text}</React.Fragment>);
  }).map((el, i) => <React.Fragment key={i}>{el}</React.Fragment>);
}
function ListView({ list, values }: { list: List; values: Values }) {
  const Tag = list.type === "orderedList" ? "ol" : "ul";
  return (
    <Tag>
      {list.content.map((li, i) => (
        <li key={i}>{li.content.map((c, j) => (c.type === "paragraph" ? <p key={j}><Words content={c.content} values={values} /></p> : <ListView key={j} list={c} values={values} />))}</li>
      ))}
    </Tag>
  );
}
function BlockView({ block: b, values, data, signedAt }: { block: Block; values: Values; data: ForBlocks; signedAt?: Date }) {
  switch (b.type) {
    case "heading": {
      const Tag = b.attrs.level === 2 ? "h2" : "h3";
      return <Tag><Words content={b.content} values={values} /></Tag>;
    }
    case "paragraph":
      return <p><Words content={b.content} values={values} /></p>;
    case "quoteBlock":
      return <QuoteBlockView block={b.attrs.key} data={data} signedAt={signedAt} />;
    default:
      return <ListView list={b} values={values} />;
  }
}

/** The wording, with the details filled in. */
export function ContractBody({ doc, values, data, signedAt }: { doc: ContractDoc; values: Values; data: ForBlocks; signedAt?: Date }) {
  return (
    <div className="contract-doc" data-numbered={doc.numbered || undefined}>
      {doc.content.map((b, i) => (
        <BlockView key={i} block={b} values={values} data={data} signedAt={signedAt} />
      ))}
    </div>
  );
}

export type SignedBy = { fullName: string; signature: string; at: Date } | null;

/** The whole contract on white paper: heading, wording and both signatures. */
export function ContractPaper({ title, data, doc, values, company, client, reference, draft }: { title: string; data: ForBlocks; doc: ContractDoc; values: Values; company: { fullName: string; signature: string; date: string } | null; client: SignedBy; reference?: string; draft?: boolean }) {
  const name = data.company.tradingName ?? data.company.name;
  return (
    <article className="light rounded-[14px] bg-card px-5 py-7 text-ink shadow-ring sm:px-12 sm:py-10 print:rounded-none print:p-0 print:shadow-none">
      <div className="flex items-center gap-3">
        <CompanyMark company={data.company} />
        <span className="font-semibold">{name}</span>
        {draft && <span className="ml-auto rounded-full bg-warning-soft px-2.5 py-0.5 text-[12px] font-medium text-warning">Draft, not signed</span>}
      </div>
      <h1 className="mt-6 text-[26px] leading-tight font-semibold tracking-[-0.025em]">{title}</h1>
      <p className="mt-1 text-ink-2">
        {data.project.name} · {data.client.name}
      </p>
      <div className="mt-6">
        <ContractBody doc={doc} values={values} data={data} signedAt={client?.at} />
      </div>
      <section className="mt-9 border-t border-line pt-5 print:break-inside-avoid">
        <h2 className="text-[16px] font-semibold">Signatures</h2>
        <div className="mt-3 grid gap-6 sm:grid-cols-2 print:grid-cols-2">
          <Signature label={`For ${name}`} signature={company?.signature} name={company?.fullName} date={company && longDate(company.date)} />
          <Signature label={data.client.name} signature={client?.signature} name={client?.fullName} date={client && longDate(client.at)} />
        </div>
        {reference && client && <p className="mt-4 font-mono text-[10.5px] break-all text-subtle">Signed online. Ref {reference.slice(0, 16)}</p>}
      </section>
    </article>
  );
}
function Signature({ label, signature, name, date }: { label: string; signature?: string; name?: string; date: string | null }) {
  return (
    <div>
      <div className="text-[12.5px] text-subtle">{label}</div>
      <div className="flex h-11 items-end border-b border-ink/40 pb-1 font-signature text-[25px] leading-none">{signature}</div>
      <div className="mt-1.5 text-[12.5px] text-ink-2">{name ? `${name}, ${date}` : "Not signed yet"}</div>
    </div>
  );
}
