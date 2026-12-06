/**
 * Where to send a player after Discord sign-in, carried in a short-lived
 * cookie because the OAuth round trip drops everything else.
 */
export const NEXT_COOKIE = "or_next";

/**
 * Only the character page, with an optional query, is ever accepted. A free
 * path here would be an open redirect: anyone could craft a sign-in link
 * that lands a player on a page of their choosing.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return /^\/join(\?[A-Za-z0-9=&%_.-]*)?$/.test(value) ? value : null;
}

/** The character page with the form pre-set to a class and role. */
export function joinWith(wowClass: string, role: string): string {
  return `/join?class=${encodeURIComponent(wowClass)}&role=${encodeURIComponent(role)}`;
}
