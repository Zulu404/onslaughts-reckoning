"use client";

import { useRef, useState, type DragEvent } from "react";
import { ClassIcon } from "@/components/wow/CharacterBadge";
import RoleIcon from "@/components/wow/RoleIcon";
import {
  PARTY_SIZE,
  autoAssign,
  partyCount,
  type Groups,
  type RaidSignup,
} from "@/lib/raids";
import { classColor } from "@/lib/wow";

// Drag and drop carried over from the No Meta roster page. Phones have no
// HTML drag events, so tapping a player and then a group does the same thing.
const DRAG_TYPE = "application/x-or-signup";

function startDrag(e: DragEvent, signupId: string) {
  e.dataTransfer.setData(DRAG_TYPE, signupId);
  e.dataTransfer.effectAllowed = "move";
}

function getDropId(e: DragEvent): string | null {
  return e.dataTransfer.getData(DRAG_TYPE) || null;
}

function initialGroups(signups: RaidSignup[]): Groups {
  return Object.fromEntries(signups.map((s) => [s.id, s.group_no]));
}

export default function GroupBuilder({
  signups,
  size,
  editable,
  myMemberId,
  action,
}: {
  /** Everyone not marked Absent, in sign-up order. */
  signups: RaidSignup[];
  size: number;
  editable: boolean;
  myMemberId: string;
  action: (formData: FormData) => void;
}) {
  const [groups, setGroups] = useState<Groups>(() => initialGroups(signups));
  const [selected, setSelected] = useState<string | null>(null);
  const parties = partyCount(size);
  const partyNumbers = Array.from({ length: parties }, (_, i) => i + 1);

  const saved = initialGroups(signups);
  const dirty = signups.some((s) => (groups[s.id] ?? null) !== (saved[s.id] ?? null));

  const inGroup = (g: number | null) =>
    signups.filter((s) => (groups[s.id] ?? null) === g);
  const bench = inGroup(null);

  function move(signupId: string, group: number | null) {
    if (group !== null && inGroup(group).length >= PARTY_SIZE) return;
    setGroups((prev) => ({ ...prev, [signupId]: group }));
    setSelected(null);
  }

  function onPlayerClick(signupId: string) {
    if (!editable) return;
    setSelected((cur) => (cur === signupId ? null : signupId));
  }

  function onTargetClick(group: number | null) {
    if (editable && selected) move(selected, group);
  }

  const placedCount = signups.length - bench.length;

  return (
    <div>
      {editable && (
        <form
          action={action}
          className="mb-4 flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="groups" value={JSON.stringify(groups)} />
          <button
            type="button"
            className="btn btn-ghost !text-xs"
            onClick={() => {
              setGroups(autoAssign(signups, size));
              setSelected(null);
            }}
          >
            Auto assign
          </button>
          <button
            type="button"
            className="btn btn-ghost !text-xs"
            onClick={() => {
              setGroups(Object.fromEntries(signups.map((s) => [s.id, null])));
              setSelected(null);
            }}
          >
            Clear groups
          </button>
          <button
            type="submit"
            className="btn btn-ember !text-xs"
            disabled={!dirty}
          >
            {dirty ? "Save groups" : "Saved"}
          </button>
          <span className="text-xs text-stone-500">
            {placedCount}/{size} placed.{" "}
            {selected
              ? "Now tap a group, or the bench, to move them."
              : "Drag players, or tap one then a group."}
          </span>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {partyNumbers.map((g) => (
          <DropZone
            key={g}
            title={`Group ${g}`}
            count={inGroup(g).length}
            capacity={PARTY_SIZE}
            editable={editable}
            highlight={!!selected}
            onDropId={(id) => move(id, g)}
            onClick={() => onTargetClick(g)}
          >
            {inGroup(g).map((s) => (
              <PlayerRow
                key={s.id}
                signup={s}
                editable={editable}
                selected={selected === s.id}
                mine={s.member_id === myMemberId}
                onClick={() => onPlayerClick(s.id)}
              />
            ))}
            {Array.from(
              { length: PARTY_SIZE - inGroup(g).length },
              (_, i) => (
                <li
                  key={`empty-${i}`}
                  className="h-8 rounded border border-dashed border-stone-800/80"
                />
              ),
            )}
          </DropZone>
        ))}
      </div>

      <div className="mt-4">
        <DropZone
          title={editable ? "Bench — not placed yet" : "Not placed yet"}
          count={bench.length}
          editable={editable}
          highlight={!!selected}
          onDropId={(id) => move(id, null)}
          onClick={() => onTargetClick(null)}
          wide
        >
          {bench.length === 0 ? (
            <li className="text-sm text-stone-600">Nobody waiting.</li>
          ) : (
            bench.map((s) => (
              <PlayerRow
                key={s.id}
                signup={s}
                editable={editable}
                selected={selected === s.id}
                mine={s.member_id === myMemberId}
                onClick={() => onPlayerClick(s.id)}
                showStatus
              />
            ))
          )}
        </DropZone>
      </div>
    </div>
  );
}

function DropZone({
  title,
  count,
  capacity,
  editable,
  highlight,
  onDropId,
  onClick,
  wide = false,
  children,
}: {
  title: string;
  count: number;
  capacity?: number;
  editable: boolean;
  highlight: boolean;
  onDropId: (id: string) => void;
  onClick: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  // Counts enter/leave pairs: dragging over a child fires leave on the
  // parent, which would otherwise flicker the highlight off.
  const counter = useRef(0);
  const [over, setOver] = useState(false);
  const full = capacity !== undefined && count >= capacity;

  return (
    <div
      onDragEnter={(e) => {
        if (!editable) return;
        e.preventDefault();
        counter.current++;
        setOver(true);
      }}
      onDragLeave={() => {
        counter.current--;
        if (counter.current === 0) setOver(false);
      }}
      onDragOver={(e) => {
        if (!editable) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = full ? "none" : "move";
      }}
      onDrop={(e) => {
        e.preventDefault();
        counter.current = 0;
        setOver(false);
        const id = getDropId(e);
        if (id) onDropId(id);
      }}
      onClick={onClick}
      className={`panel p-3 transition-colors ${
        over && !full ? "border-orange-600/70 bg-orange-950/20" : ""
      } ${highlight && editable && !full ? "cursor-pointer hover:border-orange-700/60" : ""}`}
    >
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="font-display text-xs uppercase tracking-[0.16em] text-amber-200/80">
          {title}
        </h3>
        <span className="text-xs tabular-nums text-stone-500">
          {count}
          {capacity !== undefined ? `/${capacity}` : ""}
        </span>
      </div>
      <ul className={wide ? "flex flex-wrap gap-2" : "space-y-1.5"}>{children}</ul>
    </div>
  );
}

function PlayerRow({
  signup,
  editable,
  selected,
  mine,
  onClick,
  showStatus = false,
}: {
  signup: RaidSignup;
  editable: boolean;
  selected: boolean;
  mine: boolean;
  onClick: () => void;
  showStatus?: boolean;
}) {
  return (
    <li
      draggable={editable}
      onDragStart={(e) => startDrag(e, signup.id)}
      onClick={(e) => {
        // Selecting a player must not also count as tapping their group.
        e.stopPropagation();
        onClick();
      }}
      title={signup.discord_username ?? undefined}
      className={`flex h-8 items-center gap-2 rounded border px-2 text-sm ${
        selected
          ? "border-orange-500 bg-orange-950/50"
          : mine
            ? "border-amber-700/50 bg-amber-950/20"
            : "border-stone-800 bg-stone-900/50"
      } ${editable ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <ClassIcon className={signup.class} size={18} />
      <span className="min-w-0 truncate" style={{ color: classColor(signup.class) }}>
        {signup.name}
      </span>
      <RoleIcon role={signup.role} size={12} className="ml-auto shrink-0 text-stone-500" />
      {showStatus && signup.status === "Tentative" && (
        <span className="shrink-0 text-[10px] uppercase tracking-wide text-amber-300/80">
          maybe
        </span>
      )}
    </li>
  );
}
