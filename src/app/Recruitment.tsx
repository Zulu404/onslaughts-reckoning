import { ClassIcon } from "@/components/wow/CharacterBadge";
import RoleIcon from "@/components/wow/RoleIcon";
import PriorityBadge from "@/components/recruitment/PriorityBadge";
import { joinWith } from "@/lib/next-path";
import type { RecruitmentJob } from "@/lib/recruitment";
import { classColor } from "@/lib/wow";
import { applyForJob } from "./recruitment-actions";

function JobCard({ job }: { job: RecruitmentJob }) {
  const color = classColor(job.class);

  return (
    <li className="w-60 shrink-0 snap-start">
      <form action={applyForJob} className="h-full">
        <input type="hidden" name="next" value={joinWith(job.class, job.role)} />
        <button
          type="submit"
          // A thin bar in the class colour, so the row reads at a glance.
          style={{ boxShadow: `inset 3px 0 0 0 ${color}` }}
          className="group flex h-full w-full cursor-pointer flex-col rounded-xl border border-stone-800/80 bg-[#0d0d12]/80 px-4 py-3 text-left transition-colors hover:border-orange-700/60 hover:bg-orange-950/25"
        >
          <span className="flex items-center gap-2.5">
            <ClassIcon className={job.class} size={28} />
            <span className="min-w-0 flex-1">
              <span
                className="font-display block truncate text-base leading-tight"
                style={{ color }}
              >
                {job.class}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-stone-400">
                <RoleIcon role={job.role} size={12} />
                {job.role}
              </span>
            </span>
            <span className="self-start">
              <PriorityBadge priority={job.priority} size="sm" />
            </span>
          </span>

          {job.note && (
            <span className="mt-2 block truncate text-xs text-stone-400" title={job.note}>
              {job.note}
            </span>
          )}

          <span className="mt-auto block pt-2 text-[10px] uppercase tracking-[0.18em] text-stone-500 transition-colors group-hover:text-amber-200">
            Apply as a {job.class} →
          </span>
        </button>
      </form>
    </li>
  );
}

/**
 * Floats at the foot of the first screen, so the open roles are visible
 * without scrolling. More listings than fit scroll sideways rather than
 * wrapping, which would push the panel off the bottom of the screen.
 */
export default function RecruitmentPanel({ jobs }: { jobs: RecruitmentJob[] }) {
  return (
    <section
      aria-label="Recruitment"
      className="relative z-10 mx-auto mt-6 w-max max-w-full rounded-2xl border border-orange-900/30 bg-black/55 p-3 shadow-[0_0_48px_-12px_rgba(220,48,5,0.45)] backdrop-blur-md"
    >
      <p className="mb-2 px-1 text-center text-[10px] uppercase tracking-[0.28em] text-stone-500">
        Open roles
      </p>
      <ul className="flex snap-x gap-3 overflow-x-auto pb-1">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </ul>
    </section>
  );
}
