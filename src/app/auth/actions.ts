"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { authConfigured } from "@/lib/supabase/config";
import { siteOrigin } from "@/lib/site";
import { NEXT_COOKIE, safeNext } from "@/lib/next-path";

/**
 * Takes an optional `next` field so a form can say where to land afterwards,
 * e.g. a recruitment card pre-setting the character form to its class.
 */
export async function signInWithDiscord(formData?: FormData) {
  if (!authConfigured) redirect("/join?error=unconfigured");

  const supabase = await createClient();
  const origin = await siteOrigin();

  const next = safeNext(formData?.get("next"));
  if (next) {
    (await cookies()).set(NEXT_COOKIE, next, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 10,
    });
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "discord",
    options: { redirectTo: `${origin}/auth/callback` },
  });

  if (error || !data?.url) redirect("/join?error=signin");

  redirect(data.url);
}

export async function signOut() {
  if (authConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
