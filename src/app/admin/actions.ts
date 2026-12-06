"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMember } from "@/lib/dal";
import {
  classCanFillRole,
  isValidClass,
  isValidProfession,
  isValidRole,
} from "@/lib/wow";

const MAX_PROFESSIONS = 2;

/**
 * The database is the real gatekeeper: its policies and functions refuse a
 * non-admin regardless. Checking here as well stops a stale page from even
 * attempting the write.
 */
async function requireAdmin() {
  const member = await getMember();
  if (!member?.is_officer) redirect("/admin");
  return member;
}

function refresh() {
  revalidatePath("/admin");
  revalidatePath("/roster");
  revalidatePath("/join");
}

/** Maps the database's refusal messages onto the page's error banners. */
function failure(context: string, message: string): never {
  console.error(`[admin.${context}]`, message);
  const code = message.includes("last admin")
    ? "last-admin"
    : message.includes("cannot remove yourself")
      ? "self"
      : "failed";
  redirect(`/admin?error=${code}`);
}

export async function setAdmin(memberId: string, makeAdmin: boolean) {
  const me = await requireAdmin();

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_admin", {
    p_member_id: memberId,
    p_is_admin: makeAdmin,
  });
  if (error) failure("setAdmin", error.message);

  refresh();
  // Stepping down means this page is no longer yours to see.
  if (memberId === me.id && !makeAdmin) redirect("/join");
}

export async function removePlayer(memberId: string) {
  await requireAdmin();

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", {
    p_member_id: memberId,
  });
  if (error) failure("removePlayer", error.message);

  refresh();
}

export async function adminSetMain(characterId: string) {
  await requireAdmin();

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_main_character", {
    p_character_id: characterId,
  });
  if (error) failure("adminSetMain", error.message);

  refresh();
}

export async function adminDeleteCharacter(characterId: string) {
  await requireAdmin();

  const supabase = await createClient();
  const { error } = await supabase
    .from("characters")
    .delete()
    .eq("id", characterId);
  if (error) failure("adminDeleteCharacter", error.message);

  refresh();
}

/** Every field, including class, which players cannot change themselves. */
export async function adminUpdateCharacter(
  characterId: string,
  formData: FormData,
) {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const surname = String(formData.get("surname") ?? "").trim();
  const wowClass = String(formData.get("class") ?? "");
  const role = String(formData.get("role") ?? "");
  const planned = formData.get("planned") === "on";
  const professions = formData
    .getAll("professions")
    .map(String)
    .filter(isValidProfession);

  const back = (reason: string) =>
    redirect(`/admin?edit=${characterId}&invalid=${reason}`);

  if (name.length < 2 || name.length > 24 || surname.length > 24) back("name");
  if (!isValidClass(wowClass)) back("class");
  if (!isValidRole(role) || !classCanFillRole(wowClass, role)) back("role");
  if (professions.length > MAX_PROFESSIONS) back("professions");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("characters")
    .update({
      name,
      surname: surname || null,
      class: wowClass,
      role,
      professions,
      planned,
    })
    .eq("id", characterId)
    .select("id");

  // An update that row level security filters out is not an error, it just
  // touches nothing, so an empty result is treated as a failure too.
  if (error || !data?.length) {
    console.error("[admin.adminUpdateCharacter]", error?.message ?? "no row");
    back("save");
  }

  refresh();
  redirect("/admin");
}
