import { Badge } from "@/components/ui/badge";
import { FEEDBACK_KIND_LABEL, FEEDBACK_TONE, feedbackStatusLabel, type FeedbackKind, type FeedbackStatus } from "@/core/feedback";
import { cn } from "@/lib/utils";
import { FeedbackIcon, feedbackDay } from "./feedback-list";

type Message = { id: string; fromUs: boolean; author: string; body: string; createdAt: Date };
export type Thread = { kind: FeedbackKind; title: string; body: string; status: FeedbackStatus; person: string; createdAt: Date; files: { url: string }[]; messages: Message[] };

/** One report and everything said about it. Used by the app, the site app and the owner admin. */
export function FeedbackThread({ t, ours = false }: { t: Thread; ours?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-subtle">
        <FeedbackIcon kind={t.kind} className="size-4" />
        {FEEDBACK_KIND_LABEL[t.kind]}
        <Badge tone={FEEDBACK_TONE[t.status]}>{feedbackStatusLabel(t.kind, t.status)}</Badge>
      </div>
      <Bubble who={t.person} at={t.createdAt} body={t.body} mine={!ours}>
        {t.files.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {t.files.map((f, i) => (
              <a key={f.url} href={f.url} target="_blank" rel="noopener">
                {/* eslint-disable-next-line @next/next/no-img-element -- a private, signed address */}
                <img src={f.url} alt={`Screenshot ${i + 1}`} className="h-28 rounded-lg object-cover shadow-ring" />
              </a>
            ))}
          </div>
        )}
      </Bubble>
      {t.messages.map((m) => (
        <Bubble key={m.id} who={m.fromUs ? "Builder OS" : m.author} at={m.createdAt} body={m.body} mine={m.fromUs === ours} />
      ))}
    </div>
  );
}

function Bubble({ who, at, body, mine, children }: { who: string; at: Date; body: string; mine: boolean; children?: React.ReactNode }) {
  return (
    <div className={cn("max-w-[92%] rounded-xl px-3.5 py-2.5", mine ? "self-end bg-line" : "self-start bg-card shadow-ring")}>
      <div className="mb-0.5 text-[12px] text-subtle">
        <span className="font-medium text-ink-2">{who}</span> · {feedbackDay(at)}
      </div>
      <p className="break-words whitespace-pre-wrap">{body}</p>
      {children}
    </div>
  );
}
