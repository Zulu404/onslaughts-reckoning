"use client";

import Link from "next/link";
import { useState } from "react";
import type { Character } from "@/lib/dal";
import { CLASSES, PROFESSIONS } from "@/lib/wow";

const MAX_PROFESSIONS = 2;

const INVALID: Record<string, string> = {
  name: "Name must be 2 to 24 characters, surname 24 or fewer.",
  class: "Pick a class.",
  role: "Pick a role that class can fill.",
  professions: "Two professions maximum.",
  save: "Couldn't save that. Please try again.",
};

export default function AdminCharacterForm({
  character,
  action,
  invalid,
}: {
  character: Character;
  action: (formData: FormData) => void;
  invalid?: string;
}) {
  const [wowClass, setWowClass] = useState(character.class);
  const [role, setRole] = useState(character.role);
  const [professions, setProfessions] = useState<string[]>(
    character.professions,
  );

  const roles = CLASSES.find((c) => c.name === wowClass)?.roles ?? [];

  function toggleProfession(name: string) {
    setProfessions((current) =>
      current.includes(name)
        ? current.filter((p) => p !== name)
        : current.length < MAX_PROFESSIONS
          ? [...current, name]
          : current,
    );
  }

  return (
    <form
      action={action}
      className="my-2 rounded-lg border border-orange-900/40 bg-stone-950/60 p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="admin-name">
            Name
          </label>
          <input
            id="admin-name"
            name="name"
            className="field"
            defaultValue={character.name}
            required
            minLength={2}
            maxLength={24}
            autoComplete="off"
            autoFocus
          />
        </div>
        <div>
          <label className="label" htmlFor="admin-surname">
            Surname
          </label>
          <input
            id="admin-surname"
            name="surname"
            className="field"
            defaultValue={character.surname ?? ""}
            maxLength={24}
            autoComplete="off"
          />
        </div>
        <div>
          <label className="label" htmlFor="admin-class">
            Class
          </label>
          <select
            id="admin-class"
            name="class"
            className="field"
            required
            value={wowClass}
            onChange={(e) => {
              const next = e.target.value;
              setWowClass(next);
              // Keep the role if the new class can fill it, else make the
              // admin choose rather than silently picking one.
              const nextRoles =
                CLASSES.find((c) => c.name === next)?.roles ?? [];
              if (!(nextRoles as string[]).includes(role)) setRole("");
            }}
          >
            {CLASSES.map((c) => (
              <option key={c.slug} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="admin-role">
            Role
          </label>
          <select
            id="admin-role"
            name="role"
            className="field"
            required
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="">Choose a role…</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="mt-4">
        <legend className="label">
          Professions{" "}
          <span className="normal-case opacity-60">(up to {MAX_PROFESSIONS})</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {PROFESSIONS.map((p) => {
            const checked = professions.includes(p);
            const atLimit = !checked && professions.length >= MAX_PROFESSIONS;
            return (
              <label
                key={p}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  checked
                    ? "border-orange-600 bg-orange-600/20 text-amber-100"
                    : atLimit
                      ? "border-stone-800 text-stone-600"
                      : "border-stone-700 text-stone-300 hover:border-orange-700/70"
                }`}
              >
                <input
                  type="checkbox"
                  name="professions"
                  value={p}
                  checked={checked}
                  disabled={atLimit}
                  onChange={() => toggleProfession(p)}
                  className="sr-only"
                />
                {p}
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-stone-300">
        <input
          type="checkbox"
          name="planned"
          defaultChecked={character.planned}
          className="accent-orange-600"
        />
        Planned — not rolled yet
      </label>

      {invalid && INVALID[invalid] && (
        <p className="mt-3 text-xs text-red-300">{INVALID[invalid]}</p>
      )}

      <div className="mt-4 flex items-center gap-4">
        <button type="submit" className="btn btn-ember !py-2 !text-xs">
          Save
        </button>
        <Link
          href="/admin"
          className="text-xs text-stone-500 underline-offset-2 hover:text-stone-200 hover:underline"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
