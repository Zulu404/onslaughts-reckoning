import "server-only";

import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { SUPABASE_ANON_KEY, SUPABASE_URL, authConfigured } from "./supabase/config";
import { sortJobs, type RecruitmentJob } from "./recruitment";

export const RECRUITMENT_TAG = "recruitment";

/**
 * The open listings, cached so they are part of the home page's instant first
 * paint instead of streaming in afterwards. That matters for layout: the
 * panel sits under the logo, and the ember effect measures the logo once, so
 * anything that moved it after load would leave the fire in the wrong place.
 *
 * Admin edits expire the tag straight away. The one-minute refresh is a
 * backstop for a server process that missed that, and is still long enough
 * for the listings to be prerendered. A cached scope cannot read cookies, so this uses a session-less
 * client: the table is public to read anyway.
 */
export async function getPublicRecruitment(): Promise<RecruitmentJob[]> {
  "use cache";
  cacheTag(RECRUITMENT_TAG);
  cacheLife("minutes");

  if (!authConfigured) return [];

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase
    .from("recruitment")
    .select("id, class, role, priority, note, created_at");

  if (error) console.error("[getPublicRecruitment]", error.message);

  return sortJobs((data as RecruitmentJob[] | null) ?? []);
}
