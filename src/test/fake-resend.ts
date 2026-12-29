/** A stand-in for the parts of Resend the newsletter uses, following their API docs. */
type Contact = { id: string; email: string; first_name?: string; unsubscribed: boolean; segments: string[] };
type Broadcast = { id: string; status: string; scheduled_at: string | null; subject: string; html: string; from: string; sentTo: string[] };

export function fakeResend() {
  const state = {
    segments: [] as { id: string; name: string }[],
    contacts: [] as Contact[],
    broadcasts: [] as Broadcast[],
    calls: [] as string[],
    /** Answer the next call matching this with a status (0: the call works, but the reply is lost). */
    fail: null as null | { match: RegExp; status: number },
    /** Addresses it won't take. */
    refuse: new Set<string>(),
  };
  let n = 0;
  const json = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const page = <T extends { id: string }>(all: T[], q: URLSearchParams) => {
    const from = q.get("after") ? all.findIndex((x) => x.id === q.get("after")) + 1 : 0;
    const data = all.slice(from, from + Number(q.get("limit") ?? 20));
    return json(200, { object: "list", data, has_more: from + data.length < all.length });
  };
  function handle(method: string, path: string, q: URLSearchParams, body: Record<string, unknown>): Response {
    const [, kind, key, sub, last] = path.split("/").map(decodeURIComponent);
    if (kind === "segments") {
      if (method === "GET") return page(state.segments, q);
      const s = { id: `seg${++n}`, name: String(body.name) };
      state.segments.push(s);
      return json(200, s);
    }
    if (kind === "contacts" && !key) {
      if (method === "GET")
        return page(
          state.contacts.filter((c) => c.segments.includes(q.get("segment_id") ?? "")),
          q,
        );
      const email = String(body.email);
      if (state.refuse.has(email)) return json(422, { message: "Invalid email" });
      if (state.contacts.some((c) => c.email === email)) return json(409, { message: "Contact already exists" });
      state.contacts.push({ id: `c${++n}`, email, first_name: body.first_name as string, unsubscribed: false, segments: (body.segments as { id: string }[]).map((s) => s.id) });
      return json(200, { id: `c${n}` });
    }
    if (kind === "contacts") {
      const c = state.contacts.find((x) => x.email === key);
      if (!c) return json(404, { message: "Contact not found" });
      if (method === "DELETE") state.contacts = state.contacts.filter((x) => x !== c);
      else if (sub === "segments") c.segments.push(last!);
      return json(200, { id: c.id });
    }
    if (kind === "broadcasts" && !key) {
      state.broadcasts.push({ id: `b${++n}`, status: "draft", scheduled_at: null, sentTo: [], subject: String(body.subject), html: String(body.html), from: String(body.from) });
      return json(200, { id: `b${n}` });
    }
    if (kind === "broadcasts") {
      const b = state.broadcasts.find((x) => x.id === key);
      if (!b) return json(404, { message: "Broadcast not found" });
      if (sub === "recipients")
        return page(
          (q.get("type") === "delivered" ? b.sentTo : []).map((email, i) => ({ id: `r${i}`, email })),
          q,
        );
      if (sub === "send") {
        if (b.status !== "draft") return json(422, { message: "Already sent" });
        b.status = body.scheduled_at ? "scheduled" : "sent";
        b.scheduled_at = (body.scheduled_at as string) ?? null;
        if (b.status === "sent") b.sentTo = state.contacts.filter((c) => !c.unsubscribed && c.segments.length).map((c) => c.email);
      } else if (sub === "cancel") Object.assign(b, { status: "draft", scheduled_at: null });
      else if (method === "PATCH") Object.assign(b, { subject: body.subject, html: body.html });
      else if (method === "DELETE") state.broadcasts = state.broadcasts.filter((x) => x !== b);
      return json(200, b);
    }
    return json(404, { message: "The requested endpoint does not exist." });
  }
  const fetcher = async (input: unknown, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const call = `${method} ${url.pathname}`;
    state.calls.push(call);
    const f = state.fail?.match.test(call) ? state.fail : null;
    if (f) state.fail = null;
    if (f?.status) return json(f.status, { message: "nope" });
    const res = handle(method, url.pathname, url.searchParams, init?.body ? JSON.parse(String(init.body)) : {});
    if (f) throw new TypeError("connection lost");
    return res;
  };
  return { state, fetcher };
}
