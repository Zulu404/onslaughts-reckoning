// Shared by the server pages and the client group builder, so nothing here
// may import server-only code.

export const RAID_SIZES = [10, 20, 40] as const;
export type RaidSize = (typeof RAID_SIZES)[number];

export const SIGNUP_STATUSES = ["Signed", "Tentative", "Absent"] as const;
export type SignupStatus = (typeof SIGNUP_STATUSES)[number];

export const TITLE_MAX = 60;
export const RAID_NOTE_MAX = 280;
export const PARTY_SIZE = 5;

/** Sign-ups stay open this long after the start, matching the database. */
export const SIGNUP_GRACE_MS = 60 * 60 * 1000;

export interface Raid {
  id: string;
  title: string;
  size: RaidSize;
  starts_at: string;
  note: string | null;
  created_at: string;
}

export interface RaidSignup {
  id: string;
  raid_id: string;
  member_id: string;
  character_id: string;
  status: SignupStatus;
  group_no: number | null;
  created_at: string;
  name: string;
  class: string;
  role: string;
  discord_username: string | null;
}

export function isRaidSize(n: number): n is RaidSize {
  return (RAID_SIZES as readonly number[]).includes(n);
}

export function isSignupStatus(s: string): s is SignupStatus {
  return (SIGNUP_STATUSES as readonly string[]).includes(s);
}

/** 10-man = 2 parties, 20 = 4, 40 = 8. */
export function partyCount(size: number): number {
  return Math.floor(size / PARTY_SIZE);
}

export function signupsOpen(
  raid: Pick<Raid, "starts_at">,
  now: number = Date.now(),
): boolean {
  return new Date(raid.starts_at).getTime() > now - SIGNUP_GRACE_MS;
}

/** Wording shown to players for each answer. */
export const STATUS_LABEL: Record<SignupStatus, string> = {
  Signed: "Coming",
  Tentative: "Maybe",
  Absent: "Can't come",
};

export type Groups = Record<string, number | null>;

// Damage dealers are placed in this order so the same classes end up sharing
// a party and its buffs: melee with melee, hunters together, casters together.
const DAMAGE_ORDER = [
  "Warrior",
  "Rogue",
  "Druid",
  "Paladin",
  "Shaman",
  "Hunter",
  "Priest",
  "Mage",
  "Warlock",
];

/**
 * Role-based take on the No Meta auto composer. That one was tuned for TBC
 * 25-man buffs by spec; this site only records role, so it keeps the same
 * shape (tanks together, healers spread, damage clustered) for any size.
 *
 * Only players marked Coming are placed, in sign-up order, up to the raid's
 * size; everyone else stays on the bench.
 */
export function autoAssign(signups: RaidSignup[], size: number): Groups {
  const parties = partyCount(size);
  const groups: Groups = {};
  const fill = Array.from({ length: parties + 1 }, () => 0);

  for (const s of signups) groups[s.id] = null;

  const coming = signups
    .filter((s) => s.status === "Signed")
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .slice(0, parties * PARTY_SIZE);

  const place = (s: RaidSignup, order: number[]) => {
    for (const g of order) {
      if (fill[g] < PARTY_SIZE) {
        groups[s.id] = g;
        fill[g]++;
        return;
      }
    }
  };
  const ascending = Array.from({ length: parties }, (_, i) => i + 1);

  // Tanks share party one, so one set of buffs covers whoever is tanking.
  for (const s of coming.filter((s) => s.role === "Tank")) place(s, ascending);

  // Healers one per party, round and round, so every party has one nearby.
  coming
    .filter((s) => s.role === "Heal")
    .forEach((s, i) => {
      const start = i % parties;
      place(s, [...ascending.slice(start), ...ascending.slice(0, start)]);
    });

  const damage = coming
    .filter((s) => s.role !== "Tank" && s.role !== "Heal")
    .sort(
      (a, b) => DAMAGE_ORDER.indexOf(a.class) - DAMAGE_ORDER.indexOf(b.class),
    );
  for (const s of damage) place(s, ascending);

  return groups;
}
