import "server-only";

import { redirect } from "next/navigation";
import { getMember } from "./dal";

/**
 * The database is the real gatekeeper: its policies and functions refuse a
 * non-admin regardless. Server actions check here as well so a stale page
 * never even attempts the write.
 */
export async function requireAdmin() {
  const member = await getMember();
  if (!member?.is_officer) redirect("/admin");
  return member;
}
