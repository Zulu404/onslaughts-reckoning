"use client";

import Link from "next/link";
import { useState } from "react";
import {
  NOTE_MAX,
  PRIORITIES,
  type RecruitmentJob,
} from "@/lib/recruitment";
import { CLASSES } from "@/lib/wow";

/** Used both to post a new listing and, pre-filled, to edit one. */
export default function JobForm({
  job,
  action,
  submitLabel,
}: {
  job?: RecruitmentJob;
  action: (formData: FormData) => void;
  submitLabel: string;
}) {
  const [wowClass, setWowClass] = useState(job?.class ?? "");
  const [role, setRole] = useState(job?.role ?? "");
  const roles = CLASSES.find((c) => c.name === wowClass)?.roles ?? [];
  const id = job?.id ?? "new";

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr]">
      <div>
        <label className="label" htmlFor={`class-${id}`}>
          Class
        </label>
        <select
          id={`class-${id}`}
          name="class"
          className="field"
          required
          value={wowClass}
          onChange={(e) => {
            const next = e.target.value;
            setWowClass(next);
            const nextRoles = CLASSES.find((c) => c.name === next)?.roles ?? [];
            // A one-role class has nothing to choose; otherwise keep the
            // current role only if the new class can fill it.
            setRole(
              nextRoles.length === 1
                ? nextRoles[0]
                : (nextRoles as string[]).includes(role)
                  ? role
                  : "",
            );
          }}
        >
          <option value="">Choose a class…</option>
          {CLASSES.map((c) => (
            <option key={c.slug} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor={`role-${id}`}>
          Role
        </label>
        <select
          id={`role-${id}`}
          name="role"
          className="field"
          required
          disabled={!wowClass}
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="">{wowClass ? "Choose a role…" : "Pick a class first"}</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor={`priority-${id}`}>
          Priority
        </label>
        <select
          id={`priority-${id}`}
          name="priority"
          className="field"
          required
          defaultValue={job?.priority ?? "Medium"}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-3">
        <label className="label" htmlFor={`note-${id}`}>
          Note <span className="normal-case opacity-60">(optional, shown on the card)</span>
        </label>
        <input
          id={`note-${id}`}
          name="note"
          className="field"
          maxLength={NOTE_MAX}
          defaultValue={job?.note ?? ""}
          placeholder="e.g. Raid healers for weekend dungeons"
          autoComplete="off"
        />
      </div>

      <div className="flex items-center gap-4 sm:col-span-3">
        <button type="submit" className="btn btn-ember !py-2 !text-xs">
          {submitLabel}
        </button>
        {job && (
          <Link
            href="/admin/recruitment"
            className="text-xs text-stone-500 underline-offset-2 hover:text-stone-200 hover:underline"
          >
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
