"use server";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/dal";
import { safeNext } from "@/lib/next-path";
import { signInWithDiscord } from "@/app/auth/actions";

/**
 * A recruitment card is cached, so it cannot know who is looking at it. The
 * decision is made here instead: a signed-in player goes straight to the
 * pre-set character form, anyone else through Discord sign-in first.
 */
export async function applyForJob(formData: FormData) {
  const next = safeNext(formData.get("next")) ?? "/join";
  if (await getUser()) redirect(next);
  await signInWithDiscord(formData);
}
