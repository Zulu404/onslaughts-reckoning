import Link from "next/link";
import { signInWithDiscord } from "@/app/auth/actions";
import LocalTime from "@/components/raids/LocalTime";
import SignupChip from "@/components/raids/SignupChip";
import { getMember, getRaids, type RaidSummary } from "@/lib/dal";
import { authConfigured } from "@/lib/supabase/config";
import { createRaid } from "./actions";
import RaidForm from "./RaidForm";

const INVALID: Record<string, string> = {
  title: "Give the raid a name of 2 to 60 characters.",
  size: "Pick 10, 20 or 40-man.",
  time: "Pick a start date and time.",
  note: "The note is too long.",
  failed: "That raid could not be saved. Please try again.",
};

export default async function RaidsBody({
  searchParams,
}: {
  searchParams: Promise<{ invalid?: string }>;
}) {
  const member = authConfigured ? await getMember() : null;

  if (!member) {
    return (
      <div className="panel p-5">
        <p className="text-sm text-stone-300">
          Raids are for guild members. Sign in to see what&apos;s coming up and
          sign up.
        </p>
        {authConfigured && (
          <form action={signInWithDiscord} className="mt-4">
            <button type="submit" className="btn btn-ember">
              Sign in with Discord
            </button>
          </form>
        )}
      </div>
    );
  }

  const [{ invalid }, { upcoming, past }] = await Promise.all([
    searchParams,
    getRaids(),
  ]);

  return (
    <div className="space-y-8">
      {member.is_officer && (
        <details className="panel group p-5" open={!!invalid}>
          <summary className="cursor-pointer list-none font-display text-sm uppercase tracking-[0.16em] text-amber-200/90">
            <span className="mr-2 inline-block transition-transform group-open:rotate-90">
              ›
            </span>
            Create a raid
          </summary>
          {invalid && (
            <p className="mt-4 rounded-md border border-red-900/60 bg-red-950/30 px-3 py-2 text-sm text-red-200">
              {INVALID[invalid] ?? INVALID.failed}
            </p>
          )}
          <div className="mt-4">
            <RaidForm action={createRaid} submitLabel="Create raid" />
          </div>
        </details>
      )}

      <section>
        <h2 className="label mb-3">Upcoming</h2>
        {upcoming.length === 0 ? (
          <p className="panel p-5 text-sm text-stone-400">
            No raids planned yet.
            {member.is_officer ? " Create one above." : " Check back soon."}
          </p>
        ) : (
          <ul className="space-y-3">
            {upcoming.map((raid) => (
              <RaidRow key={raid.id} raid={raid} memberId={member.id} />
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="label mb-3">Recent</h2>
          <ul className="space-y-2 opacity-70">
            {past.map((raid) => (
              <RaidRow key={raid.id} raid={raid} memberId={member.id} past />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function RaidRow({
  raid,
  memberId,
  past = false,
}: {
  raid: RaidSummary;
  memberId: string;
  past?: boolean;
}) {
  const coming = raid.signups.filter((s) => s.status === "Signed").length;
  const mine = raid.signups.find((s) => s.member_id === memberId);

  return (
    <li>
      <Link
        href={`/raids/${raid.id}`}
        className="panel flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 transition-colors hover:border-orange-800/60"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg leading-tight text-amber-100">
            {raid.title}
          </p>
          <p className="mt-0.5 text-sm text-stone-400">
            <LocalTime iso={raid.starts_at} />
          </p>
        </div>
        <span className="rounded-full border border-stone-700 px-2.5 py-0.5 text-xs text-stone-300">
          {raid.size}-man
        </span>
        <span className="text-sm tabular-nums text-stone-300">
          {coming}/{raid.size}
          <span className="text-stone-500"> coming</span>
        </span>
        {!past &&
          (mine ? (
            <SignupChip status={mine.status} />
          ) : (
            <span className="text-sm text-orange-300">Sign up →</span>
          ))}
      </Link>
    </li>
  );
}
