import Link from "next/link";
import { notFound } from "next/navigation";
import ConfirmSubmit from "@/app/admin/ConfirmSubmit";
import { ClassIcon } from "@/components/wow/CharacterBadge";
import RoleIcon from "@/components/wow/RoleIcon";
import LocalTime from "@/components/raids/LocalTime";
import SignupChip from "@/components/raids/SignupChip";
import { getMember, getMyCharacters, getRaid } from "@/lib/dal";
import {
  STATUS_LABEL,
  SIGNUP_STATUSES,
  signupsOpen,
  type RaidSignup,
} from "@/lib/raids";
import { classColor } from "@/lib/wow";
import RaidForm from "../RaidForm";
import {
  deleteRaid,
  saveGroups,
  signUp,
  updateRaid,
  withdraw,
} from "../actions";
import GroupBuilder from "./GroupBuilder";

export interface RaidSearch {
  error?: string;
  invalid?: string;
  edit?: string;
  saved?: string;
  grouped?: string;
}

const ERRORS: Record<string, string> = {
  closed: "Sign-ups for this raid have closed.",
  character: "That character isn't one of yours.",
  groups: "The groups could not be saved. Please try again.",
  failed: "Something went wrong. Please try again.",
};

const INVALID: Record<string, string> = {
  title: "Give the raid a name of 2 to 60 characters.",
  size: "Pick 10, 20 or 40-man.",
  time: "Pick a start date and time.",
  note: "The note is too long.",
  failed: "The raid could not be saved. Please try again.",
};

export default async function RaidBody({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RaidSearch>;
}) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const member = await getMember();

  if (!member) {
    return (
      <p className="panel mt-4 p-5 text-sm text-stone-300">
        Raids are for guild members. Sign in from the sidebar to see this raid.
      </p>
    );
  }

  const [data, characters] = await Promise.all([getRaid(id), getMyCharacters()]);
  if (!data) notFound();
  const { raid, signups } = data;

  const open = signupsOpen(raid);
  const mine = signups.find((s) => s.member_id === member.id) ?? null;
  const isAdmin = member.is_officer;

  const by = (status: string) => signups.filter((s) => s.status === status);
  const coming = by("Signed");
  const roleCount = (role: string) => coming.filter((s) => s.role === role).length;

  return (
    <div className="mt-4 space-y-6">
      {/* ── Heading ─────────────────────────────────────────────── */}
      <header className="panel p-5">
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl uppercase tracking-[0.14em] text-amber-200/90">
              {raid.title}
            </h1>
            <p className="mt-1 text-sm text-stone-300">
              <LocalTime iso={raid.starts_at} />
              <span className="text-stone-600"> · </span>
              {raid.size}-man
            </p>
          </div>
          {mine && <SignupChip status={mine.status} />}
        </div>
        {raid.note && (
          <p className="mt-3 whitespace-pre-line text-sm text-stone-400">
            {raid.note}
          </p>
        )}

        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Stat label="Coming" value={`${coming.length}/${raid.size}`} />
          <Stat label="Tanks" value={roleCount("Tank")} icon="Tank" />
          <Stat label="Healers" value={roleCount("Heal")} icon="Heal" />
          <Stat label="Damage" value={roleCount("Damage")} icon="Damage" />
          <Stat label="Maybe" value={by("Tentative").length} />
          <Stat label="Can't come" value={by("Absent").length} />
        </dl>

        {isAdmin && (
          <details className="group mt-5 border-t border-stone-800/80 pt-4" open={!!search.edit}>
            <summary className="cursor-pointer list-none text-sm text-stone-400 hover:text-stone-200">
              <span className="mr-1.5 inline-block transition-transform group-open:rotate-90">›</span>
              Edit raid
            </summary>
            {search.invalid && (
              <p className="mt-3 rounded-md border border-red-900/60 bg-red-950/30 px-3 py-2 text-sm text-red-200">
                {INVALID[search.invalid] ?? INVALID.failed}
              </p>
            )}
            <div className="mt-4">
              <RaidForm
                raid={raid}
                action={updateRaid.bind(null, raid.id)}
                submitLabel="Save changes"
              />
            </div>
            <form action={deleteRaid.bind(null, raid.id)} className="mt-4">
              <ConfirmSubmit
                message={`Delete ${raid.title}? Everyone's sign-ups for it are removed too.`}
                className="cursor-pointer text-sm text-red-400 hover:text-red-300"
              >
                Delete raid
              </ConfirmSubmit>
            </form>
          </details>
        )}
      </header>

      {search.error && (
        <p className="rounded-md border border-red-900/60 bg-red-950/30 px-3 py-2 text-sm text-red-200">
          {ERRORS[search.error] ?? ERRORS.failed}
        </p>
      )}

      {/* ── Your answer ─────────────────────────────────────────── */}
      <section id="sign-up" className="panel scroll-mt-6 p-5">
        <h2 className="label">Your sign-up</h2>
        {!open ? (
          <p className="mt-2 text-sm text-stone-400">
            Sign-ups for this raid have closed.
            {mine ? ` You answered: ${STATUS_LABEL[mine.status]}.` : ""}
          </p>
        ) : characters.length === 0 ? (
          <p className="mt-2 text-sm text-stone-400">
            Register a character first, then come back to sign up.{" "}
            <Link href="/join" className="text-orange-300 hover:text-orange-200">
              Register a character →
            </Link>
          </p>
        ) : (
          <>
            {search.saved && mine && (
              <p className="mt-2 text-sm text-emerald-300">
                Saved: {STATUS_LABEL[mine.status]} on {mine.name}.
              </p>
            )}
            <form
              action={signUp.bind(null, raid.id)}
              className="mt-3 flex flex-wrap items-end gap-3"
            >
              <div className="min-w-48 flex-1 sm:flex-none">
                <label className="label" htmlFor="character">
                  Character
                </label>
                <select
                  id="character"
                  name="character_id"
                  className="field"
                  defaultValue={
                    mine?.character_id ??
                    (characters.find((c) => c.is_main) ?? characters[0]).id
                  }
                >
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.class} {c.role}
                    </option>
                  ))}
                </select>
              </div>
              {SIGNUP_STATUSES.map((status) => (
                <button
                  key={status}
                  type="submit"
                  name="status"
                  value={status}
                  className={`btn ${
                    mine?.status === status
                      ? "btn-ember"
                      : status === "Signed" && !mine
                        ? "btn-ember"
                        : "btn-ghost"
                  }`}
                >
                  {STATUS_LABEL[status]}
                </button>
              ))}
            </form>
            {mine && (
              <form action={withdraw.bind(null, raid.id)} className="mt-3">
                <button
                  type="submit"
                  className="cursor-pointer text-xs text-stone-500 hover:text-stone-300"
                >
                  Remove my sign-up
                </button>
              </form>
            )}
          </>
        )}
      </section>

      {/* ── Groups ──────────────────────────────────────────────── */}
      <section id="groups" className="scroll-mt-6">
        <h2 className="label mb-3">Groups</h2>
        {search.grouped && (
          <p className="mb-3 text-sm text-emerald-300">Groups saved.</p>
        )}
        <GroupBuilder
          signups={signups.filter((s) => s.status !== "Absent")}
          size={raid.size}
          editable={isAdmin}
          myMemberId={member.id}
          action={saveGroups.bind(null, raid.id)}
        />
      </section>

      {by("Absent").length > 0 && (
        <section>
          <h2 className="label mb-3">Can&apos;t come</h2>
          <ul className="flex flex-wrap gap-2">
            {by("Absent").map((s) => (
              <NameTag key={s.id} signup={s} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | number;
  icon?: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {icon && <RoleIcon role={icon} size={13} className="text-stone-500" />}
      <dt className="text-stone-500">{label}</dt>
      <dd className="tabular-nums text-stone-200">{value}</dd>
    </div>
  );
}

function NameTag({ signup }: { signup: RaidSignup }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-stone-900/50 px-2 py-1 text-sm">
      <ClassIcon className={signup.class} size={16} />
      <span style={{ color: classColor(signup.class) }}>{signup.name}</span>
    </li>
  );
}
