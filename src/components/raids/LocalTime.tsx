"use client";

import { useHydrated } from "./useHydrated";

// The server cannot know the viewer's timezone, so it renders the guild's
// server time (WoW EU realms keep Central European time) and the browser
// swaps in the viewer's own once it has loaded.
const SERVER_TZ = "Europe/Paris";

const STYLES = {
  full: {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  },
  date: { weekday: "short", day: "numeric", month: "short" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

function format(iso: string, style: keyof typeof STYLES, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", { ...STYLES[style], timeZone }).format(
    new Date(iso),
  );
}

export default function LocalTime({
  iso,
  style = "full",
  className,
}: {
  iso: string;
  style?: keyof typeof STYLES;
  className?: string;
}) {
  const hydrated = useHydrated();
  const text = format(iso, style, hydrated ? undefined : SERVER_TZ);

  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  );
}
