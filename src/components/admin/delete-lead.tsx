"use client";

import { deleteLeadAction } from "@/app/admin/leads/actions";

export function DeleteLead({ id, email }: { id: string; email: string }) {
  return (
    <form
      action={deleteLeadAction}
      onSubmit={(e) => {
        if (!window.confirm(`Delete ${email} and everything they've asked for? Their link will stop working.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="text-[12px] text-subtle hover:text-danger hover:underline">
        Delete
      </button>
    </form>
  );
}
