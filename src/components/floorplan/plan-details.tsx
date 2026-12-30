"use client";

import { Field, control } from "@/components/app/form-fields";

export type PlanLinks = { projects: { id: string; name: string }[]; clients: { id: string; name: string }[] };
export type Details = { name: string; projectId: string; clientId: string };

/** Name, project and client. A project already has a client, so choosing one hides the other. */
export function PlanDetailsFields({ value, onChange, links, error, placeholder = "e.g. Ground floor, option A" }: { value: Details; onChange: (v: Details) => void; links: PlanLinks; error?: string; placeholder?: string }) {
  return (
    <>
      <Field label="Name" error={error}>
        <input className={control} value={value.name} maxLength={200} placeholder={placeholder} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </Field>
      {links.projects.length > 0 && (
        <Field label="Project">
          <select className={control} value={value.projectId} onChange={(e) => onChange({ ...value, projectId: e.target.value })}>
            <option value="">None</option>
            {links.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {!value.projectId && links.clients.length > 0 && (
        <Field label="Client">
          <select className={control} value={value.clientId} onChange={(e) => onChange({ ...value, clientId: e.target.value })}>
            <option value="">None</option>
            {links.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
    </>
  );
}
