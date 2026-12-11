"use client";

import { useState } from "react";
import { useHydrated } from "@/components/raids/useHydrated";
import { RAID_NOTE_MAX, RAID_SIZES, TITLE_MAX, type Raid } from "@/lib/raids";

const DEFAULT_TIME = "20:00";

const pad = (n: number) => String(n).padStart(2, "0");

/** Date and time parts in the browser's own timezone, for the inputs. */
function toLocalParts(iso: string) {
  const d = new Date(iso);
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/** The exact moment the admin picked, or "" until both parts are filled. */
function toIso(date: string, time: string) {
  if (!date || !time) return "";
  const d = new Date(`${date}T${time}`);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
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
  // An existing raid's time is shown in the admin's own timezone, which the
  // server cannot know, so it is filled in once the page has loaded.
  //
  // Separate date and time fields rather than one datetime-local: some
  // browsers report that one as empty until every part of it is filled in,
  // which left the submit button looking dead with no reason given.
  const hydrated = useHydrated();
  const saved = hydrated && raid ? toLocalParts(raid.starts_at) : null;
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const dateValue = date ?? saved?.date ?? "";
  const timeValue = time ?? saved?.time ?? (raid ? "" : DEFAULT_TIME);

  // The fields have no timezone, so the browser converts them to an exact
  // moment before sending; the server stores that moment.
  const iso = toIso(dateValue, timeValue);
  const id = raid?.id ?? "new";

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <div className="sm:col-span-3">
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
        <label className="label" htmlFor={`date-${id}`}>
          Date
        </label>
        <input
          id={`date-${id}`}
          type="date"
          className="field"
          required
          value={dateValue}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <div>
        <label className="label" htmlFor={`time-${id}`}>
          Start time <span className="normal-case text-stone-600">(yours)</span>
        </label>
        <input
          id={`time-${id}`}
          type="time"
          className="field"
          required
          value={timeValue}
          onChange={(e) => setTime(e.target.value)}
        />
      </div>

      <input type="hidden" name="starts_at" value={iso} />

      <div className="sm:col-span-3">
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

      <div className="sm:col-span-3">
        {/* Never disabled: the required fields above make the browser point
            at whatever is missing, which a greyed-out button never did. */}
        <button type="submit" className="btn btn-ember">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
