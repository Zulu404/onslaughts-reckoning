import "server-only";

import { cache } from "react";
import { createClient } from "./supabase/server";
import { authConfigured } from "./supabase/config";
import { sortJobs, type RecruitmentJob } from "./recruitment";
import { SIGNUP_GRACE_MS, type Raid, type RaidSignup } from "./raids";

export interface Member {
  id: string;
  discord_id: string;
  discord_username: string | null;
  discord_avatar: string | null;
  status: "pending" | "accepted" | "rejected";
  is_officer: boolean;
  officer_note: string | null;
  created_at: string;
}

export interface Character {
  id: string;
  member_id: string;
  name: string;
  surname: string | null;
  class: string;
  role: string;
  professions: string[];
  is_main: boolean;
  planned: boolean;
  created_at: string;
}

export interface RosterEntry extends Omit<Character, "created_at"> {
  discord_username: string | null;
  discord_avatar: string | null;
}

/**
 * getUser() revalidates the token against the auth server, unlike getSession()
 * which trusts whatever is in the cookie. Everything downstream of this is an
 * authorization decision, so it has to be the checked one.
 */
export const getUser = cache(async () => {
  if (!authConfigured) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  // A missing session is normal and not worth logging; anything else is not.
  if (error && error.name !== "AuthSessionMissingError") {
    console.error("[dal.getUser]", error.message);
  }
  return data?.user ?? null;
});

export const getMember = cache(async (): Promise<Member | null> => {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .select(
      "id, discord_id, discord_username, discord_avatar, status, is_officer, officer_note, created_at",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  // Logged so a broken query is distinguishable from a genuinely absent row,
  // which the pages render very differently.
  if (error) console.error("[dal.getMember]", error.message);

  return (data as Member | null) ?? null;
});

export const getMyCharacters = cache(async (): Promise<Character[]> => {
  const member = await getMember();
  if (!member) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("characters")
    .select("*")
    .eq("member_id", member.id)
    .order("is_main", { ascending: false })
    .order("created_at", { ascending: true });

  if (error) console.error("[dal.getMyCharacters]", error.message);

  return (data as Character[] | null) ?? [];
});

/** Reads the public view, so it works for signed-out visitors too. */
export const getRoster = cache(async (): Promise<RosterEntry[]> => {
  if (!authConfigured) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("roster")
    .select("*")
    .order("is_main", { ascending: false })
    .order("name", { ascending: true });

  if (error) console.error("[dal.getRoster]", error.message);

  return (data as RosterEntry[] | null) ?? [];
});

export interface AdminPlayer {
  id: string;
  discord_username: string | null;
  is_officer: boolean;
  created_at: string;
  characters: Character[];
}

/**
 * Every player with all their characters, for the admin page. Row level
 * security only returns other people's rows to an admin, so a non-admin
 * calling this gets back just themselves rather than an error.
 */
export const getAdminPlayers = cache(async (): Promise<AdminPlayer[]> => {
  const member = await getMember();
  if (!member?.is_officer) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .select("id, discord_username, is_officer, created_at, characters(*)")
    .order("created_at", { ascending: true });

  if (error) console.error("[dal.getAdminPlayers]", error.message);

  const players = (data as AdminPlayer[] | null) ?? [];
  // Main first, then alts in the order they were registered, as elsewhere.
  for (const p of players) {
    p.characters.sort(
      (a, b) =>
        Number(b.is_main) - Number(a.is_main) ||
        a.created_at.localeCompare(b.created_at),
    );
  }
  return players;
});

/** Public: open recruitment listings for the home page, best first. */
export const getRecruitment = cache(async (): Promise<RecruitmentJob[]> => {
  if (!authConfigured) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recruitment")
    .select("id, class, role, priority, note, created_at");

  if (error) console.error("[dal.getRecruitment]", error.message);

  return sortJobs((data as RecruitmentJob[] | null) ?? []);
});

const RAID_COLUMNS = "id, title, size, starts_at, note, created_at";

export interface RaidSummary extends Raid {
  signups: Pick<RaidSignup, "member_id" | "status">[];
}

/**
 * Every raid still open for sign-ups, soonest first, plus the most recent
 * finished ones. Members only: row level security returns nothing to anyone
 * else, so a signed-out call is an empty list rather than an error.
 */
export const getRaids = cache(
  async (): Promise<{ upcoming: RaidSummary[]; past: RaidSummary[] }> => {
    const member = await getMember();
    if (!member) return { upcoming: [], past: [] };

    const supabase = await createClient();
    const cutoff = new Date(Date.now() - SIGNUP_GRACE_MS).toISOString();
    const select = `${RAID_COLUMNS}, signups:raid_signups(member_id, status)`;

    const [upcoming, past] = await Promise.all([
      supabase
        .from("raids")
        .select(select)
        .gt("starts_at", cutoff)
        .order("starts_at", { ascending: true }),
      supabase
        .from("raids")
        .select(select)
        .lte("starts_at", cutoff)
        .order("starts_at", { ascending: false })
        .limit(10),
    ]);

    if (upcoming.error) console.error("[dal.getRaids]", upcoming.error.message);
    if (past.error) console.error("[dal.getRaids]", past.error.message);

    return {
      upcoming: (upcoming.data as RaidSummary[] | null) ?? [],
      past: (past.data as RaidSummary[] | null) ?? [],
    };
  },
);

export const getRaid = cache(
  async (
    raidId: string,
  ): Promise<{ raid: Raid; signups: RaidSignup[] } | null> => {
    const member = await getMember();
    // Not a uuid means not a raid; asking Postgres would only log an error.
    if (!member || !/^[0-9a-f-]{36}$/i.test(raidId)) return null;

    const supabase = await createClient();
    const [raid, signups] = await Promise.all([
      supabase.from("raids").select(RAID_COLUMNS).eq("id", raidId).maybeSingle(),
      supabase
        .from("raid_signup_details")
        .select("*")
        .eq("raid_id", raidId)
        .order("created_at", { ascending: true }),
    ]);

    if (raid.error) console.error("[dal.getRaid]", raid.error.message);
    if (signups.error) console.error("[dal.getRaid]", signups.error.message);
    if (!raid.data) return null;

    return {
      raid: raid.data as Raid,
      signups: (signups.data as RaidSignup[] | null) ?? [],
    };
  },
);

/** The next raid still open for sign-ups, and the caller's answer to it. */
export const getNextRaid = cache(
  async (): Promise<{
    raid: Raid;
    signedCount: number;
    mine: RaidSignup | null;
  } | null> => {
    const member = await getMember();
    if (!member) return null;

    const supabase = await createClient();
    const cutoff = new Date(Date.now() - SIGNUP_GRACE_MS).toISOString();
    const { data: raid, error } = await supabase
      .from("raids")
      .select(RAID_COLUMNS)
      .gt("starts_at", cutoff)
      .order("starts_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) console.error("[dal.getNextRaid]", error.message);
    if (!raid) return null;

    const { data: signups, error: sErr } = await supabase
      .from("raid_signup_details")
      .select("*")
      .eq("raid_id", raid.id);
    if (sErr) console.error("[dal.getNextRaid]", sErr.message);

    const rows = (signups as RaidSignup[] | null) ?? [];
    return {
      raid: raid as Raid,
      signedCount: rows.filter((s) => s.status === "Signed").length,
      mine: rows.find((s) => s.member_id === member.id) ?? null,
    };
  },
);
