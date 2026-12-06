"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { NOTE_MAX, isValidPriority } from "@/lib/recruitment";
import { RECRUITMENT_TAG } from "@/lib/recruitment-public";
import { createClient } from "@/lib/supabase/server";
import { classCanFillRole, isValidClass, isValidRole } from "@/lib/wow";

const PAGE = "/admin/recruitment";

function refresh() {
  revalidatePath(PAGE);
  // The home page reads a cached copy; this expires it so the next visitor
  // sees the change straight away.
  updateTag(RECRUITMENT_TAG);
}

/** Returns the clean values, or the reason they were refused. */
function parse(formData: FormData) {
  const wowClass = String(formData.get("class") ?? "");
  const role = String(formData.get("role") ?? "");
  const priority = String(formData.get("priority") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!isValidClass(wowClass)) return { reason: "class" } as const;
  if (!isValidRole(role) || !classCanFillRole(wowClass, role)) {
    return { reason: "role" } as const;
  }
  if (!isValidPriority(priority)) return { reason: "priority" } as const;
  if (note.length > NOTE_MAX) return { reason: "note" } as const;

  return {
    values: { class: wowClass, role, priority, note: note || null },
  } as const;
}

/** Postgres unique violation: that class and role is already listed. */
function errorReason(code: string | undefined) {
  return code === "23505" ? "duplicate" : "failed";
}

export async function createJob(formData: FormData) {
  await requireAdmin();

  const parsed = parse(formData);
  if ("reason" in parsed) redirect(`${PAGE}?invalid=${parsed.reason}`);

  const supabase = await createClient();
  const { error } = await supabase.from("recruitment").insert(parsed.values);
  if (error) {
    console.error("[recruitment.createJob]", error.message);
    redirect(`${PAGE}?invalid=${errorReason(error.code)}`);
  }

  refresh();
  redirect(PAGE);
}

export async function updateJob(jobId: string, formData: FormData) {
  await requireAdmin();

  const parsed = parse(formData);
  if ("reason" in parsed) {
    redirect(`${PAGE}?edit=${jobId}&invalid=${parsed.reason}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recruitment")
    .update(parsed.values)
    .eq("id", jobId)
    .select("id");

  if (error || !data?.length) {
    console.error("[recruitment.updateJob]", error?.message ?? "no row");
    redirect(`${PAGE}?edit=${jobId}&invalid=${errorReason(error?.code)}`);
  }

  refresh();
  redirect(PAGE);
}

export async function deleteJob(jobId: string) {
  await requireAdmin();

  const supabase = await createClient();
  const { error } = await supabase.from("recruitment").delete().eq("id", jobId);
  if (error) {
    console.error("[recruitment.deleteJob]", error.message);
    redirect(`${PAGE}?invalid=failed`);
  }

  refresh();
}
