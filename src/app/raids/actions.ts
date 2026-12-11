"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import {
  RAID_NOTE_MAX,
  TITLE_MAX,
  isRaidSize,
  isSignupStatus,
} from "@/lib/raids";
import { createClient } from "@/lib/supabase/server";

const LIST = "/raids";
const page = (raidId: string) => `/raids/${raidId}`;

function refresh(raidId?: string) {
  // Every hub page shows the next raid in the sidebar, so the whole layout
  // is stale after any change, not just the raid pages.
  revalidatePath("/", "layout");
  revalidatePath(LIST);
  if (raidId) revalidatePath(page(raidId));
}

/** Returns the clean values, or the reason they were refused. */
function parseRaid(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const size = Number(formData.get("size"));
  const startsAt = new Date(String(formData.get("starts_at") ?? ""));
  const note = String(formData.get("note") ?? "").trim();

  if (title.length < 2 || title.length > TITLE_MAX) {
    return { reason: "title" } as const;
  }
  if (!isRaidSize(size)) return { reason: "size" } as const;
  if (Number.isNaN(startsAt.getTime())) return { reason: "time" } as const;
  if (note.length > RAID_NOTE_MAX) return { reason: "note" } as const;

  return {
    values: {
      title,
      size,
      starts_at: startsAt.toISOString(),
      note: note || null,
    },
  } as const;
}

export async function createRaid(formData: FormData) {
  const admin = await requireAdmin();

  const parsed = parseRaid(formData);
  if ("reason" in parsed) redirect(`${LIST}?invalid=${parsed.reason}`);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("raids")
    .insert({ ...parsed.values, created_by: admin.id })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[raids.createRaid]", error?.message ?? "no row");
    redirect(`${LIST}?invalid=failed`);
  }

  refresh();
  redirect(page(data.id));
}

export async function updateRaid(raidId: string, formData: FormData) {
  await requireAdmin();

  const parsed = parseRaid(formData);
  if ("reason" in parsed) {
    redirect(`${page(raidId)}?edit=1&invalid=${parsed.reason}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("raids")
    .update(parsed.values)
    .eq("id", raidId)
    .select("id");

  if (error || !data?.length) {
    console.error("[raids.updateRaid]", error?.message ?? "no row");
    redirect(`${page(raidId)}?edit=1&invalid=failed`);
  }

  refresh(raidId);
  redirect(page(raidId));
}

export async function deleteRaid(raidId: string) {
  await requireAdmin();

  const supabase = await createClient();
  const { error } = await supabase.from("raids").delete().eq("id", raidId);
  if (error) {
    console.error("[raids.deleteRaid]", error.message);
    redirect(`${page(raidId)}?error=failed`);
  }

  refresh();
  redirect(LIST);
}

/** Maps the database's refusal to a message the raid page knows. */
function signupError(message: string | undefined) {
  if (message?.includes("raid closed")) return "closed";
  if (message?.includes("not your character")) return "character";
  return "failed";
}

export async function signUp(raidId: string, formData: FormData) {
  const characterId = String(formData.get("character_id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!characterId || !isSignupStatus(status)) {
    redirect(`${page(raidId)}?error=failed#sign-up`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("raid_sign_up", {
    p_raid_id: raidId,
    p_character_id: characterId,
    p_status: status,
  });

  if (error) {
    console.error("[raids.signUp]", error.message);
    redirect(`${page(raidId)}?error=${signupError(error.message)}#sign-up`);
  }

  refresh(raidId);
  redirect(`${page(raidId)}?saved=1#sign-up`);
}

export async function withdraw(raidId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("raid_withdraw", { p_raid_id: raidId });
  if (error) {
    console.error("[raids.withdraw]", error.message);
    redirect(`${page(raidId)}?error=failed#sign-up`);
  }

  refresh(raidId);
  redirect(`${page(raidId)}#sign-up`);
}

export async function saveGroups(raidId: string, formData: FormData) {
  await requireAdmin();

  let groups: unknown;
  try {
    groups = JSON.parse(String(formData.get("groups") ?? "{}"));
  } catch {
    redirect(`${page(raidId)}?error=groups#groups`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_raid_groups", {
    p_raid_id: raidId,
    p_groups: groups,
  });

  if (error) {
    console.error("[raids.saveGroups]", error.message);
    redirect(`${page(raidId)}?error=groups#groups`);
  }

  refresh(raidId);
  redirect(`${page(raidId)}?grouped=1#groups`);
}
