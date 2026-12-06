// Shared by the home page, the admin page and the server actions, so it holds
// no server-only imports.

export const PRIORITIES = ["High", "Medium", "Low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const NOTE_MAX = 140;

export interface RecruitmentJob {
  id: string;
  class: string;
  role: string;
  priority: Priority;
  note: string | null;
  created_at: string;
}

export function isValidPriority(p: string): p is Priority {
  return (PRIORITIES as readonly string[]).includes(p);
}

/** Highest priority first, then alphabetically by class and role. */
export function sortJobs(jobs: RecruitmentJob[]): RecruitmentJob[] {
  const rank = (p: string) => PRIORITIES.indexOf(p as Priority);
  return [...jobs].sort(
    (a, b) =>
      rank(a.priority) - rank(b.priority) ||
      a.class.localeCompare(b.class) ||
      a.role.localeCompare(b.role),
  );
}
