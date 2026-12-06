import Link from "next/link";
import { ClassIcon } from "@/components/wow/CharacterBadge";
import RoleIcon from "@/components/wow/RoleIcon";
import PriorityBadge from "@/components/recruitment/PriorityBadge";
import { getRecruitment, getUser } from "@/lib/dal";
import { joinWith } from "@/lib/next-path";
import type { RecruitmentJob } from "@/lib/recruitment";
import { classColor } from "@/lib/wow";
import { signInWithDiscord } from "@/app/auth/actions";

const LINE = "font-display mt-5 text-center text-sm uppercase tracking-[0.3em] sm:text-base";

/**
 * "Now Recruiting" under the logo, shown only while there is at least one
 * open listing, so the page never claims to recruit when it isn't. With
 * nothing open it keeps its height, so the logo above doesn't jump.
 */
export async function RecruitingLine() {
  const jobs = await getRecruitment();
  if (jobs.length === 0) return <RecruitingLineFallback />;

  return (
    <a
      href="#recruitment"
      className={`${LINE} block text-amber-200/90 transition-colors hover:text-amber-100`}
    >
      Now Recruiting
    </a>
  );
}

export function RecruitingLineFallback() {
  return <p aria-hidden className={`${LINE} invisible`}>Now Recruiting</p>;
}

function CardBody({ job, signedIn }: { job: RecruitmentJob; signedIn: boolean }) {
  const color = classColor(job.class);
  return (
    <>
      <div className="flex items-start gap-3">
        <ClassIcon className={job.class} size={36} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight" style={{ color }}>
            {job.class}
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-stone-400">
            <RoleIcon role={job.role} size={13} />
            {job.role}
          </p>
        </div>
        <PriorityBadge priority={job.priority} />
      </div>

      {job.note && (
        <p className="mt-3 text-sm leading-relaxed text-stone-400">{job.note}</p>
      )}

      <p className="mt-4 text-xs uppercase tracking-[0.18em] text-stone-500 transition-colors group-hover:text-amber-200">
        {signedIn ? `Add a ${job.class}` : `Register as a ${job.class}`} →
      </p>
    </>
  );
}

const CARD =
  "group flex h-full w-full cursor-pointer flex-col rounded-xl border border-stone-800/80 bg-[#0d0d12]/85 p-5 text-left backdrop-blur-sm transition-colors hover:border-orange-700/60 hover:bg-orange-950/20";

function JobCard({ job, signedIn }: { job: RecruitmentJob; signedIn: boolean }) {
  const href = joinWith(job.class, job.role);
  // A thin bar in the class colour, so the grid reads at a glance.
  const accent = { boxShadow: `inset 3px 0 0 0 ${classColor(job.class)}` };

  if (signedIn) {
    return (
      <Link href={href} className={CARD} style={accent}>
        <CardBody job={job} signedIn />
      </Link>
    );
  }

  // Signed out: the card itself starts the Discord sign-in, and the hidden
  // field brings them back to the character form already set to this job.
  return (
    <form action={signInWithDiscord} className="h-full">
      <input type="hidden" name="next" value={href} />
      <button type="submit" className={CARD} style={accent}>
        <CardBody job={job} signedIn={false} />
      </button>
    </form>
  );
}

/** The open listings, below the first screen. Renders nothing when empty. */
export default async function RecruitmentSection() {
  const jobs = await getRecruitment();
  if (jobs.length === 0) return null;

  const signedIn = Boolean(await getUser());

  return (
    <section
      id="recruitment"
      className="relative z-10 mx-auto max-w-5xl scroll-mt-8 px-6 pb-24"
    >
      <div className="mb-3 flex items-center gap-4">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-orange-800/60" />
        <h2 className="font-display shrink-0 text-sm uppercase tracking-[0.3em] text-amber-200/90">
          Recruitment
        </h2>
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-orange-800/60" />
      </div>
      <p className="mb-10 text-center text-sm text-stone-500">
        The classes and roles we&apos;re looking for right now.
      </p>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {jobs.map((job) => (
          <li key={job.id}>
            <JobCard job={job} signedIn={signedIn} />
          </li>
        ))}
      </ul>
    </section>
  );
}
