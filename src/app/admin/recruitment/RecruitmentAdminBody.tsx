import Link from "next/link";
import { ClassIcon } from "@/components/wow/CharacterBadge";
import RoleIcon from "@/components/wow/RoleIcon";
import PriorityBadge from "@/components/recruitment/PriorityBadge";
import { getMember, getRecruitment } from "@/lib/dal";
import { classColor } from "@/lib/wow";
import ConfirmSubmit from "../ConfirmSubmit";
import JobForm from "./JobForm";
import { createJob, deleteJob, updateJob } from "./actions";

const INVALID: Record<string, string> = {
  class: "Pick a class.",
  role: "Pick a role that class can fill.",
  priority: "Pick a priority.",
  note: "The note must be 140 characters or fewer.",
  duplicate: "That class and role is already listed. Edit the existing one instead.",
  failed: "That didn't go through. Please try again.",
};

function ErrorLine({ invalid }: { invalid?: string }) {
  if (!invalid || !INVALID[invalid]) return null;
  return (
    <p className="mt-3 rounded border border-red-900/60 bg-red-950/40 px-3 py-2 text-sm text-red-200">
      {INVALID[invalid]}
    </p>
  );
}

export default async function RecruitmentAdminBody({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; invalid?: string }>;
}) {
  const { edit, invalid } = await searchParams;
  const me = await getMember();

  if (!me?.is_officer) {
    return (
      <div className="panel p-6">
        <p className="text-stone-300">This page is for guild admins.</p>
      </div>
    );
  }

  const jobs = await getRecruitment();
  // An error belongs to the edit form if one is open, otherwise to "add".
  const editing = jobs.some((j) => j.id === edit);

  return (
    <>
      <section className="panel p-5">
        <h2 className="font-display mb-4 text-sm uppercase tracking-[0.2em] text-amber-200/90">
          Post a listing
        </h2>
        <JobForm action={createJob} submitLabel="Add to home page" />
        {!editing && <ErrorLine invalid={invalid} />}
      </section>

      <section className="panel mt-6 p-5">
        <h2 className="font-display mb-1 text-sm uppercase tracking-[0.2em] text-amber-200/90">
          On the home page
        </h2>
        <p className="mb-3 text-xs text-stone-500">
          Shown highest priority first. With nothing listed, the recruitment
          section and the &ldquo;Now Recruiting&rdquo; line are hidden.
        </p>

        {jobs.length === 0 ? (
          <p className="py-3 text-sm text-stone-500">Nothing listed.</p>
        ) : (
          <ul>
            {jobs.map((job) =>
              job.id === edit ? (
                <li
                  key={job.id}
                  className="my-2 rounded-lg border border-orange-900/40 bg-stone-950/60 p-4"
                >
                  <JobForm
                    job={job}
                    action={updateJob.bind(null, job.id)}
                    submitLabel="Save"
                  />
                  <ErrorLine invalid={invalid} />
                </li>
              ) : (
                <li
                  key={job.id}
                  className="flex flex-wrap items-center gap-3 border-b border-stone-800/60 py-3 last:border-0"
                >
                  <ClassIcon className={job.class} size={22} />
                  <span className="font-medium" style={{ color: classColor(job.class) }}>
                    {job.class}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-stone-400">
                    <RoleIcon role={job.role} size={13} />
                    {job.role}
                  </span>
                  <PriorityBadge priority={job.priority} />
                  {job.note && (
                    <span className="min-w-0 basis-full truncate text-xs text-stone-500 sm:basis-auto">
                      {job.note}
                    </span>
                  )}

                  <span className="ml-auto flex items-center gap-3 text-xs">
                    <Link
                      href={`/admin/recruitment?edit=${job.id}`}
                      className="text-stone-400 underline-offset-2 hover:text-amber-200 hover:underline"
                    >
                      Edit
                    </Link>
                    <form action={deleteJob.bind(null, job.id)}>
                      <ConfirmSubmit
                        message={`Take the ${job.class} ${job.role} listing off the home page?`}
                        className="cursor-pointer text-stone-600 underline-offset-2 hover:text-red-300 hover:underline"
                      >
                        Remove
                      </ConfirmSubmit>
                    </form>
                  </span>
                </li>
              ),
            )}
          </ul>
        )}
      </section>
    </>
  );
}
