import Link from "next/link";
import LocalTime from "@/components/raids/LocalTime";
import SignupChip from "@/components/raids/SignupChip";
import { getNextRaid } from "@/lib/dal";
import { authConfigured } from "@/lib/supabase/config";

/**
 * Foot of the sidebar: the next raid and a way to answer it. Shown only to
 * signed-in members, since raids are not public.
 */
export default async function NextRaid() {
  const next = authConfigured ? await getNextRaid() : null;
  if (!next) return null;

  const { raid, signedCount, mine } = next;
  const href = `/raids/${raid.id}`;

  return (
    <div className="border-t border-stone-900/80 px-3 py-3">
      <p className="label">Next raid</p>
      <div className="mt-1.5 rounded-lg border border-orange-900/40 bg-gradient-to-b from-orange-950/30 to-transparent p-3">
        <Link
          href={href}
          className="block truncate font-display text-sm leading-tight text-amber-100 hover:text-amber-50"
        >
          {raid.title}
        </Link>
        <p className="mt-0.5 text-xs text-stone-400">
          <LocalTime iso={raid.starts_at} />
        </p>
        <p className="mt-0.5 text-xs text-stone-500">
          {raid.size}-man · {signedCount}/{raid.size} coming
        </p>

        {mine ? (
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <SignupChip status={mine.status} />
            <Link
              href={`${href}#sign-up`}
              className="text-xs text-stone-400 hover:text-stone-200"
            >
              Change →
            </Link>
          </div>
        ) : (
          <Link href={`${href}#sign-up`} className="btn btn-ember mt-2.5 w-full !text-xs">
            Sign up
          </Link>
        )}
      </div>
    </div>
  );
}
