import { Suspense } from "react";
import ActiveNavLink from "./ActiveNavLink";
import { NavLinkView } from "./NavLinkView";

/**
 * The URL is per-request data on routes with an id in them (a raid page), so
 * reading it needs a Suspense boundary. The link prerenders unhighlighted and
 * the highlight is filled in from the URL; the link itself works either way.
 */
export default function NavLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Suspense fallback={<NavLinkView href={href} label={label} active={false} />}>
      <ActiveNavLink href={href} label={label} />
    </Suspense>
  );
}
