"use client";

import { useState } from "react";
import { useHydrated } from "@/components/raids/useHydrated";
import { RAID_NOTE_MAX, RAID_SIZES, TITLE_MAX, type Raid } from "@/lib/raids";

/** "2026-12-12T20:00" in the browser's own timezone, for datetime-local. */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Used both to create a raid and, pre-filled, to edit one. */
export default function RaidForm({
  raid,
  action,
  submitLabel,
}: {
  raid?: Raid;
  action: (formData: FormData) => void;
  submitLabel: string;
}) {
  // Filled in after mount: the server does not know the admin's timezone,
  // and the input has to show their local time.
  const hydrated = useHydrated();
  const [edited, setLocal] = useState<string | null>(null);
  const local =
    edited ?? (hydrated && raid ? toLocalInput(raid.starts_at) : "");

  // The input has no timezone, so the browser converts it to an exact
  // moment before it is sent; the server then stores that moment.
  const iso = local ? new Date(local).toISOString() : "";
  const id = raid?.id ?? "new";

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`title-${id}`}>
          Raid
        </label>
        <input
          id={`title-${id}`}
          name="title"
          className="field"
          required
          minLength={2}
          maxLength={TITLE_MAX}
          placeholder="Molten Core"
          defaultValue={raid?.title}
        />
      </div>

      <div>
        <label className="label" htmlFor={`size-${id}`}>
          Size
        </label>
        <select
          id={`size-${id}`}
          name="size"
          className="field"
          required
          defaultValue={raid?.size ?? 40}
        >
          {RAID_SIZES.map((s) => (
            <option key={s} value={s}>
              {s}-man
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor={`when-${id}`}>
          Starts (your time)
        </label>
        <input
          id={`when-${id}`}
          type="datetime-local"
          className="field"
          required
          value={local}
          onChange={(e) => setLocal(e.target.value)}
        />
        <input type="hidden" name="starts_at" value={iso} />
      </div>

      <div className="sm:col-span-2">
        <label className="label" htmlFor={`note-${id}`}>
          Note <span className="normal-case text-stone-600">(optional)</span>
        </label>
        <textarea
          id={`note-${id}`}
          name="note"
          rows={2}
          maxLength={RAID_NOTE_MAX}
          className="field"
          placeholder="Bring fire resistance. Invites at 19:45."
          defaultValue={raid?.note ?? ""}
        />
      </div>

      <div className="sm:col-span-2">
        <button type="submit" className="btn btn-ember" disabled={!iso}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
